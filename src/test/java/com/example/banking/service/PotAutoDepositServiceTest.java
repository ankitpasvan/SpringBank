package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.model.Account;
import com.example.banking.model.AccountType;
import com.example.banking.model.SavingsPot;
import com.example.banking.repository.AccountBalanceRepository;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.PotAutoDepositRunRepository;
import com.example.banking.repository.SavingsPotRepository;

/**
 * Real scheduler test against the database: the monthly auto-deposit moves
 * money once per month, never twice, and a pot with too little money in its
 * source account is skipped (and retried when the account is topped up).
 */
@DataJpaTest
@Import({PotAutoDepositService.class, SavingsPotService.class, AccountBalanceRepository.class})
class PotAutoDepositServiceTest {

    private static final String USER_ID = "user-1";

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private SavingsPotRepository potRepository;

    @Autowired
    private PotAutoDepositRunRepository runRepository;

    @Autowired
    private PotAutoDepositService autoDepositService;

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void monthlyDeposit_runsOncePerMonth() {
        Account account = accountRepository.save(
                new Account("555555555555", USER_ID, AccountType.SAVINGS, new BigDecimal("5000.00")));
        SavingsPot pot = potWithAutoDeposit("Holiday", account.getId(), "1000.00");

        YearMonth month = YearMonth.of(2026, 12);
        autoDepositService.runAutoDepositsForMonth(month);
        autoDepositService.runAutoDepositsForMonth(month);

        assertEquals(new BigDecimal("1000.00"), potRepository.findById(pot.getId()).orElseThrow().getBalance());
        assertEquals(new BigDecimal("4000.00"),
                accountRepository.findById(account.getId()).orElseThrow().getBalance());
        assertTrue(runRepository.existsByPotIdAndRunMonth(pot.getId(), "2026-12"));
        // One deposit only, even though the month ran twice.

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void insufficientFunds_skippedAndRetriedAfterTopUp() {
        Account account = accountRepository.save(
                new Account("666666666666", USER_ID, AccountType.SAVINGS, new BigDecimal("500.00")));
        SavingsPot pot = potWithAutoDeposit("Emergency", account.getId(), "1000.00");

        YearMonth month = YearMonth.of(2026, 12);
        autoDepositService.runAutoDepositsForMonth(month);

        assertEquals(new BigDecimal("0.00"), potRepository.findById(pot.getId()).orElseThrow().getBalance());
        assertFalse(runRepository.existsByPotIdAndRunMonth(pot.getId(), "2026-12"));

        // Top the account up and the same month deposits on the next run.
        Account toppedUp = accountRepository.findById(account.getId()).orElseThrow();
        toppedUp.setBalance(new BigDecimal("2000.00"));
        accountRepository.save(toppedUp);
        autoDepositService.runAutoDepositsForMonth(month);

        assertEquals(new BigDecimal("1000.00"), potRepository.findById(pot.getId()).orElseThrow().getBalance());
        assertTrue(runRepository.existsByPotIdAndRunMonth(pot.getId(), "2026-12"));

        cleanUp();
    }

    private SavingsPot potWithAutoDeposit(String name, String accountId, String amount) {
        SavingsPot pot = new SavingsPot(USER_ID, name, "INR", new BigDecimal("50000.00"), "target");
        pot.setAutoDepositAmount(new BigDecimal(amount));
        pot.setAutoDepositAccountId(accountId);
        return potRepository.save(pot);
    }

    private void cleanUp() {
        runRepository.deleteAll();
        potRepository.deleteAll();
        accountRepository.deleteAll();
    }
}
