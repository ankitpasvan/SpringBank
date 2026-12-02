package com.example.banking.service;

import java.time.YearMonth;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.example.banking.exception.InvalidRequestException;
import com.example.banking.model.PotAutoDepositRun;
import com.example.banking.model.SavingsPot;
import com.example.banking.repository.PotAutoDepositRunRepository;
import com.example.banking.repository.SavingsPotRepository;

/**
 * Recurring monthly auto-deposit into Savings Pots. A pot is enrolled when
 * it has both an auto-deposit amount and a source account. Once per calendar
 * month the configured amount moves from that account into the pot.
 *
 * One pot's deposit and its run record share one transaction, so a month is
 * never deposited twice; a pot that fails (insufficient funds, missing
 * account) is skipped and retried the next day, and never fails the batch.
 */
@Service
public class PotAutoDepositService {

    private static final Logger log = LoggerFactory.getLogger(PotAutoDepositService.class);

    private final SavingsPotRepository potRepository;
    private final SavingsPotService potService;
    private final PotAutoDepositRunRepository runRepository;
    private final TransactionTemplate transactionTemplate;

    public PotAutoDepositService(SavingsPotRepository potRepository, SavingsPotService potService,
                                 PotAutoDepositRunRepository runRepository,
                                 PlatformTransactionManager transactionManager) {
        this.potRepository = potRepository;
        this.potService = potService;
        this.runRepository = runRepository;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    /** Runs at 02:00 every day; deposits once per calendar month per enrolled pot. */
    @Scheduled(cron = "0 0 2 * * *")
    public void runDailyAutoDeposits() {
        runAutoDepositsForMonth(YearMonth.now());
    }

    public void runAutoDepositsForMonth(YearMonth month) {
        String monthKey = month.toString(); // yyyy-MM
        List<SavingsPot> enrolled =
                potRepository.findByAutoDepositAmountIsNotNullAndAutoDepositAccountIdIsNotNull();
        for (SavingsPot pot : enrolled) {
            if (runRepository.existsByPotIdAndRunMonth(pot.getId(), monthKey)) {
                continue;
            }
            try {
                transactionTemplate.executeWithoutResult(status -> {
                    potService.addMoney(pot.getUserId(), pot.getId(),
                            pot.getAutoDepositAccountId(), pot.getAutoDepositAmount());
                    runRepository.save(new PotAutoDepositRun(pot.getId(), monthKey,
                            pot.getAutoDepositAmount()));
                });
            } catch (InvalidRequestException ex) {
                log.warn("Auto-deposit skipped for pot {} ({}): {}", pot.getId(), monthKey, ex.getMessage());
                continue;
            }
            log.info("Auto-deposit of {} into pot {} for {}", pot.getAutoDepositAmount(), pot.getId(), monthKey);
        }
    }
}
