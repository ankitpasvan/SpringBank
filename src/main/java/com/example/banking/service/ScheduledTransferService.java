package com.example.banking.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.example.banking.dto.ActiveRequest;
import com.example.banking.dto.ScheduledTransferRequest;
import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.dto.ScheduledTransferRunResponse;
import com.example.banking.dto.TransferResponse;
import com.example.banking.exception.InsufficientFundsException;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.ScheduleFrequency;
import com.example.banking.model.ScheduledTransfer;
import com.example.banking.model.ScheduledTransferRun;
import com.example.banking.model.ScheduledTransferRunStatus;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.ScheduledTransferRepository;
import com.example.banking.repository.ScheduledTransferRunRepository;

/**
 * Standing instructions: repeat a transfer on a schedule. The daily job runs
 * at 02:00 (same slot as the pot auto-deposits) and executes every active
 * schedule whose next run date has arrived.
 *
 * Two guards make a run impossible to execute twice:
 * <ol>
 *   <li>one run row per (schedule, date) — the unique constraint is the
 *       backstop, and the transfer + run row + advance share one transaction,
 *       so they commit together or not at all;</li>
 *   <li>the transfer itself runs under a deterministic idempotency key,
 *       {@code scheduled:&lt;scheduleId&gt;:&lt;runDate&gt;} — if the process
 *       ever died between moving the money and recording the run, a retry
 *       replays the same transfer instead of moving money twice.</li>
 * </ol>
 * A failed run (usually insufficient funds) is recorded, not hidden, and the
 * schedule still advances — one bad run never blocks the next one, and a
 * schedule that missed runs executes once, never a bulk catch-up.
 */
@Service
public class ScheduledTransferService {

    private static final Logger log = LoggerFactory.getLogger(ScheduledTransferService.class);

    private static final int MONEY_SCALE = 2;

    private final ScheduledTransferRepository scheduleRepository;
    private final ScheduledTransferRunRepository runRepository;
    private final AccountRepository accountRepository;
    private final TransferService transferService;
    private final TransactionTemplate transactionTemplate;

    public ScheduledTransferService(ScheduledTransferRepository scheduleRepository,
                                    ScheduledTransferRunRepository runRepository,
                                    AccountRepository accountRepository,
                                    TransferService transferService,
                                    PlatformTransactionManager transactionManager) {
        this.scheduleRepository = scheduleRepository;
        this.runRepository = runRepository;
        this.accountRepository = accountRepository;
        this.transferService = transferService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Transactional
    public ScheduledTransferResponse create(String userId, ScheduledTransferRequest request) {
        BigDecimal money = normalize(request.amount());

        if (request.fromAccountId().equals(request.toAccountId())) {
            throw new InvalidRequestException("Cannot schedule a transfer to the same account");
        }
        if (!accountRepository.existsByIdAndUserId(request.fromAccountId(), userId)) {
            throw new ResourceNotFoundException("Account not found with id: " + request.fromAccountId());
        }
        if (!accountRepository.existsById(request.toAccountId())) {
            throw new ResourceNotFoundException("Account not found with id: " + request.toAccountId());
        }

        LocalDate startDate = request.startDate() != null ? request.startDate() : LocalDate.now();
        if (startDate.isBefore(LocalDate.now())) {
            throw new InvalidRequestException("Start date cannot be in the past");
        }

        ScheduledTransfer schedule = new ScheduledTransfer(userId, request.fromAccountId(),
                request.toAccountId(), money, request.description(), request.frequency(), startDate);
        return toResponse(scheduleRepository.save(schedule));
    }

    @Transactional(readOnly = true)
    public List<ScheduledTransferResponse> list(String userId) {
        return scheduleRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ScheduledTransferResponse get(String userId, String id) {
        return toResponse(ownedSchedule(userId, id));
    }

    @Transactional
    public ScheduledTransferResponse setActive(String userId, String id, ActiveRequest request) {
        ScheduledTransfer schedule = ownedSchedule(userId, id);
        schedule.setActive(request.active());
        schedule.setUpdatedAt(Instant.now());
        return toResponse(scheduleRepository.save(schedule));
    }

    @Transactional
    public void cancel(String userId, String id) {
        ScheduledTransfer schedule = ownedSchedule(userId, id);
        runRepository.deleteAll(runRepository.findByScheduleIdOrderByRunDateDesc(id));
        scheduleRepository.delete(schedule);
    }

    @Transactional(readOnly = true)
    public List<ScheduledTransferRunResponse> listRuns(String userId, String id) {
        ownedSchedule(userId, id);
        return runRepository.findByScheduleIdOrderByRunDateDesc(id).stream()
                .map(run -> new ScheduledTransferRunResponse(run.getId(), run.getScheduleId(),
                        run.getRunDate(), run.getStatus(), run.getAmount(), run.getTransactionId(),
                        run.getFailureReason(), run.getCreatedAt()))
                .toList();
    }

    /** Runs at 02:00 every day; executes every active schedule that is due. */
    @Scheduled(cron = "0 0 2 * * *")
    public void runDailyScheduledTransfers() {
        runDueSchedules(LocalDate.now());
    }

    /** Testable entry point: run every due schedule as of the given date. */
    public void runDueSchedules(LocalDate today) {
        List<ScheduledTransfer> due =
                scheduleRepository.findByActiveTrueAndNextRunDateLessThanEqual(today);
        for (ScheduledTransfer schedule : due) {
            runOneSchedule(schedule);
        }
    }

    private void runOneSchedule(ScheduledTransfer schedule) {
        LocalDate runDate = schedule.getNextRunDate();

        // Safety net: a run row for this date means the money already moved.
        if (runRepository.existsByScheduleIdAndRunDate(schedule.getId(), runDate)) {
            advanceSchedule(schedule);
            return;
        }

        String idempotencyKey = "scheduled:" + schedule.getId() + ":" + runDate;
        try {
            transactionTemplate.executeWithoutResult(tx -> {
                TransferResponse result = transferService.transfer(
                        schedule.getFromAccountId(), schedule.getUserId(), schedule.getToAccountId(),
                        schedule.getAmount(), schedule.getDescription(), idempotencyKey);
                runRepository.save(new ScheduledTransferRun(schedule.getId(), runDate,
                        ScheduledTransferRunStatus.SUCCESS, schedule.getAmount(),
                        result.transactionId(), null));
                advanceSchedule(schedule);
            });
            log.info("Scheduled transfer {} ran for {}: {} moved", schedule.getId(), runDate,
                    schedule.getAmount());
        } catch (RuntimeException ex) {
            // The transfer (and its idempotency claim) rolled back with the
            // transaction, so the failure is recorded in its own transaction
            // and the schedule still advances — one failed run never blocks
            // the next one, and never fails the batch for other schedules.
            transactionTemplate.executeWithoutResult(tx -> {
                runRepository.save(new ScheduledTransferRun(schedule.getId(), runDate,
                        ScheduledTransferRunStatus.FAILED, schedule.getAmount(), null,
                        failureReason(ex)));
                advanceSchedule(schedule);
            });
            log.warn("Scheduled transfer {} skipped for {}: {}", schedule.getId(), runDate,
                    failureReason(ex));
        }
    }

    private void advanceSchedule(ScheduledTransfer schedule) {
        LocalDate next = switch (schedule.getFrequency()) {
            case DAILY -> schedule.getNextRunDate().plusDays(1);
            case WEEKLY -> schedule.getNextRunDate().plusWeeks(1);
            case MONTHLY -> schedule.getNextRunDate().plusMonths(1);
        };
        schedule.setNextRunDate(next);
        schedule.setUpdatedAt(Instant.now());
        scheduleRepository.save(schedule);
    }

    private ScheduledTransfer ownedSchedule(String userId, String id) {
        return scheduleRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Scheduled transfer not found with id: " + id));
    }

    private ScheduledTransferResponse toResponse(ScheduledTransfer schedule) {
        String fromNumber = accountRepository.findById(schedule.getFromAccountId())
                .map(account -> account.getAccountNumber()).orElse(null);
        String toNumber = accountRepository.findById(schedule.getToAccountId())
                .map(account -> account.getAccountNumber()).orElse(null);
        return new ScheduledTransferResponse(schedule.getId(), schedule.getFromAccountId(), fromNumber,
                schedule.getToAccountId(), toNumber, schedule.getAmount(), schedule.getDescription(),
                schedule.getFrequency(), schedule.getNextRunDate(), schedule.isActive(),
                schedule.getCreatedAt(), schedule.getUpdatedAt());
    }

    private String failureReason(RuntimeException ex) {
        if (ex instanceof InsufficientFundsException) {
            return "Insufficient funds";
        }
        String message = ex.getMessage();
        if (message == null || message.isBlank()) {
            return "Transfer failed";
        }
        return message.length() > 255 ? message.substring(0, 255) : message;
    }

    private BigDecimal normalize(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("Amount must be greater than zero");
        }
        return amount.setScale(MONEY_SCALE, RoundingMode.UNNECESSARY);
    }
}
