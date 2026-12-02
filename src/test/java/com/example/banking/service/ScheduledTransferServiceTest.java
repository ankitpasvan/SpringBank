package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.dto.ScheduledTransferRequest;
import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.Account;
import com.example.banking.model.AccountType;
import com.example.banking.model.ScheduleFrequency;
import com.example.banking.model.ScheduledTransferRunStatus;
import com.example.banking.repository.AccountBalanceRepository;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.AuditLogRepository;
import com.example.banking.repository.IdempotencyRecordRepository;
import com.example.banking.repository.ScheduledTransferRepository;
import com.example.banking.repository.ScheduledTransferRunRepository;
import com.example.banking.repository.TransactionRepository;

/**
 * Real scheduler test against the database: a due schedule moves money once,
 * never twice; a bounced run is recorded and the schedule still advances; a
 * paused schedule is skipped; validation and ownership hold.
 */
@DataJpaTest
@Import({ScheduledTransferService.class, TransferService.class, AuditLogService.class,
        AccountBalanceRepository.class, IdempotencyService.class})
class ScheduledTransferServiceTest {

    private static final String USER_ID = "user-1";
    private static final String OTHER_USER_ID = "user-2";
    // Relative to the real today: the old fixed date (2026-12-02) went stale
    // the day after it was written and every schedule was rejected as
    // "start date in the past". Derived dates below are relative too.
    private static final LocalDate TODAY = LocalDate.now();

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private ScheduledTransferRepository scheduleRepository;

    @Autowired
    private ScheduledTransferRunRepository runRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private IdempotencyRecordRepository idempotencyRecordRepository;

    @Autowired
    private ScheduledTransferService scheduledTransferService;

    @MockitoBean
    private RedisClient redisClient;

    @BeforeEach
    void stubRedisDown() {
        lenient().when(redisClient.get(anyString())).thenReturn(Optional.empty());
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void monthlySchedule_runsOncePerMonth() {
        Account sender = account("777777777777", "5000.00");
        Account receiver = account("888888888888", "0.00");
        ScheduledTransferResponse schedule = createSchedule(sender, receiver, "1000.00",
                ScheduleFrequency.MONTHLY, TODAY);

        scheduledTransferService.runDueSchedules(TODAY);
        scheduledTransferService.runDueSchedules(TODAY);

        assertEquals(new BigDecimal("4000.00"), balanceOf(sender));
        assertEquals(new BigDecimal("1000.00"), balanceOf(receiver));
        assertEquals(1, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());
        assertEquals(ScheduledTransferRunStatus.SUCCESS,
                runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).get(0).getStatus());
        assertEquals(TODAY.plusMonths(1),
                scheduleRepository.findById(schedule.id()).orElseThrow().getNextRunDate());
        // One transfer only, even though the due date ran twice.
        assertEquals(2, transactionRepository.count());

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void insufficientFunds_failedRunRecordedAndScheduleStillAdvances() {
        Account sender = account("777777777778", "500.00");
        Account receiver = account("888888888889", "0.00");
        ScheduledTransferResponse schedule = createSchedule(sender, receiver, "1000.00",
                ScheduleFrequency.MONTHLY, TODAY);

        scheduledTransferService.runDueSchedules(TODAY);

        assertEquals(new BigDecimal("500.00"), balanceOf(sender));
        assertEquals(new BigDecimal("0.00"), balanceOf(receiver));
        assertEquals(1, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());
        assertEquals(ScheduledTransferRunStatus.FAILED,
                runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).get(0).getStatus());
        assertEquals("Insufficient funds",
                runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).get(0).getFailureReason());
        assertEquals(TODAY.plusMonths(1),
                scheduleRepository.findById(schedule.id()).orElseThrow().getNextRunDate());

        // Top the account up: the NEXT month's run succeeds.
        Account toppedUp = accountRepository.findById(sender.getId()).orElseThrow();
        toppedUp.setBalance(new BigDecimal("2000.00"));
        accountRepository.save(toppedUp);
        scheduledTransferService.runDueSchedules(TODAY.plusMonths(1));

        assertEquals(new BigDecimal("1000.00"), balanceOf(sender));
        assertEquals(new BigDecimal("1000.00"), balanceOf(receiver));
        assertEquals(2, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void weeklyAndDaily_advanceByTheRightStep() {
        Account sender = account("777777777779", "5000.00");
        Account receiver = account("888888888890", "0.00");
        ScheduledTransferResponse weekly = createSchedule(sender, receiver, "100.00",
                ScheduleFrequency.WEEKLY, TODAY);
        ScheduledTransferResponse daily = createSchedule(sender, receiver, "50.00",
                ScheduleFrequency.DAILY, TODAY);

        scheduledTransferService.runDueSchedules(TODAY);

        assertEquals(TODAY.plusDays(7),
                scheduleRepository.findById(weekly.id()).orElseThrow().getNextRunDate());
        assertEquals(TODAY.plusDays(1),
                scheduleRepository.findById(daily.id()).orElseThrow().getNextRunDate());
        assertEquals(new BigDecimal("4850.00"), balanceOf(sender));

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void pausedSchedule_isSkippedUntilResumed() {
        Account sender = account("777777777780", "5000.00");
        Account receiver = account("888888888891", "0.00");
        ScheduledTransferResponse schedule = createSchedule(sender, receiver, "1000.00",
                ScheduleFrequency.MONTHLY, TODAY);

        scheduledTransferService.setActive(USER_ID, schedule.id(),
                new com.example.banking.dto.ActiveRequest(false));
        scheduledTransferService.runDueSchedules(TODAY);

        assertEquals(0, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());
        assertEquals(new BigDecimal("5000.00"), balanceOf(sender));
        assertEquals(TODAY,
                scheduleRepository.findById(schedule.id()).orElseThrow().getNextRunDate());

        scheduledTransferService.setActive(USER_ID, schedule.id(),
                new com.example.banking.dto.ActiveRequest(true));
        scheduledTransferService.runDueSchedules(TODAY);

        assertEquals(new BigDecimal("4000.00"), balanceOf(sender));
        assertEquals(1, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void create_sameAccount_rejected() {
        Account sender = account("777777777781", "5000.00");
        ScheduledTransferRequest request = new ScheduledTransferRequest(sender.getId(), sender.getId(),
                new BigDecimal("100.00"), "self", ScheduleFrequency.MONTHLY, TODAY);

        assertThrows(InvalidRequestException.class,
                () -> scheduledTransferService.create(USER_ID, request));

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void create_unknownAccounts_return404() {
        Account sender = account("777777777782", "5000.00");
        ScheduledTransferRequest ghostReceiver = new ScheduledTransferRequest(sender.getId(), "ghost",
                new BigDecimal("100.00"), null, ScheduleFrequency.MONTHLY, TODAY);
        assertThrows(ResourceNotFoundException.class,
                () -> scheduledTransferService.create(USER_ID, ghostReceiver));

        ScheduledTransferRequest ghostSender = new ScheduledTransferRequest("ghost", sender.getId(),
                new BigDecimal("100.00"), null, ScheduleFrequency.MONTHLY, TODAY);
        assertThrows(ResourceNotFoundException.class,
                () -> scheduledTransferService.create(USER_ID, ghostSender));

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void create_pastStartDate_rejected() {
        Account sender = account("777777777783", "5000.00");
        Account receiver = account("888888888892", "0.00");
        ScheduledTransferRequest request = new ScheduledTransferRequest(sender.getId(), receiver.getId(),
                new BigDecimal("100.00"), null, ScheduleFrequency.MONTHLY, TODAY.minusDays(1));

        assertThrows(InvalidRequestException.class,
                () -> scheduledTransferService.create(USER_ID, request));

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void cancel_removesScheduleAndRuns() {
        Account sender = account("777777777784", "5000.00");
        Account receiver = account("888888888893", "0.00");
        ScheduledTransferResponse schedule = createSchedule(sender, receiver, "100.00",
                ScheduleFrequency.MONTHLY, TODAY);
        scheduledTransferService.runDueSchedules(TODAY);
        assertEquals(1, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());

        scheduledTransferService.cancel(USER_ID, schedule.id());

        assertFalse(scheduleRepository.existsById(schedule.id()));
        assertEquals(0, runRepository.findByScheduleIdOrderByRunDateDesc(schedule.id()).size());
        assertThrows(ResourceNotFoundException.class,
                () -> scheduledTransferService.listRuns(USER_ID, schedule.id()));

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void runs_onlyVisibleToOwner() {
        Account sender = account("777777777785", "5000.00");
        Account receiver = account("888888888894", "0.00");
        ScheduledTransferResponse schedule = createSchedule(sender, receiver, "100.00",
                ScheduleFrequency.MONTHLY, TODAY);

        assertThrows(ResourceNotFoundException.class,
                () -> scheduledTransferService.listRuns(OTHER_USER_ID, schedule.id()));
        assertThrows(ResourceNotFoundException.class,
                () -> scheduledTransferService.get(OTHER_USER_ID, schedule.id()));
        // The owner can list runs (none yet — the schedule has not run).
        assertEquals(0, scheduledTransferService.listRuns(USER_ID, schedule.id()).size());

        cleanUp();
    }

    private Account account(String number, String balance) {
        return accountRepository.save(
                new Account(number, USER_ID, AccountType.SAVINGS, new BigDecimal(balance)));
    }

    private ScheduledTransferResponse createSchedule(Account sender, Account receiver, String amount,
                                                     ScheduleFrequency frequency, LocalDate startDate) {
        return scheduledTransferService.create(USER_ID, new ScheduledTransferRequest(
                sender.getId(), receiver.getId(), new BigDecimal(amount), "scheduled test",
                frequency, startDate));
    }

    private BigDecimal balanceOf(Account account) {
        return accountRepository.findById(account.getId()).orElseThrow().getBalance();
    }

    private void cleanUp() {
        runRepository.deleteAll();
        scheduleRepository.deleteAll();
        transactionRepository.deleteAll();
        auditLogRepository.deleteAll();
        idempotencyRecordRepository.deleteAll();
        accountRepository.deleteAll();
    }
}
