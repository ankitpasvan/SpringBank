package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.dto.TransferResponse;
import com.example.banking.exception.InsufficientFundsException;
import com.example.banking.model.Account;
import com.example.banking.model.AccountType;
import com.example.banking.repository.AccountBalanceRepository;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.AuditLogRepository;
import com.example.banking.repository.TransactionRepository;

/**
 * Real concurrency test: several threads move money out of the SAME account
 * at the same time, against the real database. The pessimistic write lock in
 * AccountBalanceRepository must serialize the withdrawals, so the balance can
 * never go negative and no money can be lost or created.
 *
 * The test method runs with NO transaction (NOT_SUPPORTED): the setup rows
 * must be committed before the worker threads start, or they could not see
 * them. Cleanup is explicit at the end of each test for the same reason.
 */
@DataJpaTest
@Import({TransferService.class, IdempotencyService.class, AccountBalanceRepository.class,
        AuditLogService.class})
class ConcurrentTransferTest {

    private static final String SENDER = "user-1";
    private static final String RECEIVER = "user-2";

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private TransferService transferService;

    @MockitoBean
    private RedisClient redisClient;

    @AfterEach
    void tearDown() {
        // Belt and braces: the explicit cleanup at the end of each test is
        // what actually runs (this one is rolled back with the test transaction).
        transactionRepository.deleteAll();
        auditLogRepository.deleteAll();
        accountRepository.deleteAll();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void tenConcurrentTransfers_allSucceed_balanceEndsAtZero() throws Exception {
        String from = "111111111111";
        String to = "222222222222";
        String[] ids = seedAccounts(from, to, "1000.00", "0.00");

        TransferOutcome outcome = runConcurrentTransfers(ids[0], ids[1], "100.00", 10);

        assertEquals(10, outcome.successes());
        assertEquals(0, outcome.failures());
        assertEquals(new BigDecimal("0.00"), balanceOf(from));
        assertEquals(new BigDecimal("1000.00"), balanceOf(to));
        assertEquals(20, transactionRepository.count());
        // One audit entry per account affected by each transfer.
        assertEquals(20, auditLogRepository.count());

        cleanUp();
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    void tenConcurrentTransfersOf200_onlyFiveSucceed_balanceNeverGoesNegative() throws Exception {
        String from = "333333333333";
        String to = "444444444444";
        String[] ids = seedAccounts(from, to, "1000.00", "0.00");

        TransferOutcome outcome = runConcurrentTransfers(ids[0], ids[1], "200.00", 10);

        assertEquals(5, outcome.successes());
        assertEquals(5, outcome.failures());
        assertEquals(new BigDecimal("0.00"), balanceOf(from));
        assertEquals(new BigDecimal("1000.00"), balanceOf(to));
        assertEquals(10, transactionRepository.count());
        assertEquals(10, auditLogRepository.count());

        cleanUp();
    }

    private String[] seedAccounts(String fromNumber, String toNumber, String fromBalance, String toBalance) {
        Account sender = accountRepository.save(
                new Account(fromNumber, SENDER, AccountType.SAVINGS, new BigDecimal(fromBalance)));
        Account receiver = accountRepository.save(
                new Account(toNumber, RECEIVER, AccountType.SAVINGS, new BigDecimal(toBalance)));
        // Transfer takes account IDs (UUIDs), not the 12-digit numbers.
        return new String[]{sender.getId(), receiver.getId()};
    }

    private TransferOutcome runConcurrentTransfers(String fromAccountId, String toAccountId, String amount, int threads)
            throws InterruptedException {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<TransferResponse>> futures = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                start.await();
                return transferService.transfer(fromAccountId, SENDER, toAccountId, new BigDecimal(amount), "concurrent", null);
            }));
        }
        start.countDown();
        pool.shutdown();
        assertTrue(pool.awaitTermination(30, TimeUnit.SECONDS), "transfers did not finish in time");

        int successes = 0;
        int failures = 0;
        for (Future<TransferResponse> future : futures) {
            try {
                future.get();
                successes++;
            } catch (ExecutionException ex) {
                assertInstanceOf(InsufficientFundsException.class, ex.getCause());
                failures++;
            }
        }
        return new TransferOutcome(successes, failures);
    }

    private BigDecimal balanceOf(String accountNumber) {
        return accountRepository.findByAccountNumber(accountNumber).orElseThrow().getBalance();
    }

    private void cleanUp() {
        transactionRepository.deleteAll();
        auditLogRepository.deleteAll();
        accountRepository.deleteAll();
    }

    private record TransferOutcome(int successes, int failures) {
    }
}
