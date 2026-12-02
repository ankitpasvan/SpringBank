package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.Account;
import com.example.banking.model.AccountType;
import com.example.banking.model.Transaction;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.TransactionSearchRepository;

@ExtendWith(MockitoExtension.class)
class StatementServiceTest {

    private static final String ACCOUNT_ID = "acc-1";
    private static final String USER_ID = "user-1";

    @Mock
    private AccountRepository accountRepository;

    @Mock
    private TransactionSearchRepository transactionSearchRepository;

    private StatementService statementService;

    @BeforeEach
    void setUp() {
        statementService = new StatementService(accountRepository, transactionSearchRepository);
    }

    private Account account() {
        return new Account("123456789012", USER_ID, AccountType.SAVINGS, new BigDecimal("3000.00"));
    }

    private Transaction tx(TransactionType type, String amount, String balanceAfter, String description) {
        return new Transaction(ACCOUNT_ID, type, new BigDecimal(amount), new BigDecimal(balanceAfter), description);
    }

    private void stubOwnerAndRows(List<Transaction> rows, Transaction before) {
        when(accountRepository.existsByIdAndUserId(ACCOUNT_ID, USER_ID)).thenReturn(true);
        when(accountRepository.findById(ACCOUNT_ID)).thenReturn(Optional.of(account()));
        when(transactionSearchRepository.searchAll(any(), any(), any())).thenReturn(rows);
        when(transactionSearchRepository.findLastBefore(any(), any())).thenReturn(Optional.ofNullable(before));
    }

    @Test
    void buildStatement_openingAndClosingBalances() {
        // Repository returns newest first; the statement reads oldest first.
        Transaction older = tx(TransactionType.DEPOSIT, "1000.00", "2000.00", "salary");
        Transaction newer = tx(TransactionType.WITHDRAWAL, "500.00", "1500.00", "atm");
        Transaction before = tx(TransactionType.DEPOSIT, "1000.00", "1000.00", "opening");
        stubOwnerAndRows(List.of(newer, older), before);

        StatementService.Statement statement = statementService.buildStatement(
                ACCOUNT_ID, USER_ID, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));

        assertEquals(new BigDecimal("1000.00"), statement.openingBalance());
        assertEquals(new BigDecimal("1500.00"), statement.closingBalance());
        assertEquals(2, statement.transactions().size());
        assertEquals("salary", statement.transactions().get(0).description());
        assertEquals("atm", statement.transactions().get(1).description());
    }

    @Test
    void buildStatement_noTransactionsInRange_openingEqualsClosing() {
        Transaction before = tx(TransactionType.DEPOSIT, "1000.00", "1000.00", "opening");
        stubOwnerAndRows(List.of(), before);

        StatementService.Statement statement = statementService.buildStatement(
                ACCOUNT_ID, USER_ID, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));

        assertEquals(new BigDecimal("1000.00"), statement.openingBalance());
        assertEquals(new BigDecimal("1000.00"), statement.closingBalance());
        assertTrue(statement.transactions().isEmpty());
    }

    @Test
    void toCsv_signsAmountsByTypeAndEscapesCommas() {
        Transaction older = tx(TransactionType.DEPOSIT, "1000.00", "2000.00", "salary, December");
        Transaction newer = tx(TransactionType.WITHDRAWAL, "500.00", "1500.00", "atm");
        Transaction before = tx(TransactionType.DEPOSIT, "1000.00", "1000.00", "opening");
        stubOwnerAndRows(List.of(newer, older), before);

        StatementService.Statement statement = statementService.buildStatement(
                ACCOUNT_ID, USER_ID, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));
        String csv = new String(statementService.toCsv(statement), java.nio.charset.StandardCharsets.UTF_8);

        assertTrue(csv.startsWith("Date,Type,Description,Amount,Balance after\n"));
        assertTrue(csv.contains("\"salary, December\",1000.00,2000.00"));
        assertTrue(csv.contains("WITHDRAWAL,atm,-500.00,1500.00"));
    }

    @Test
    void toPdf_startsWithPdfHeader() {
        Transaction older = tx(TransactionType.DEPOSIT, "1000.00", "2000.00", "salary");
        stubOwnerAndRows(List.of(older), null);

        StatementService.Statement statement = statementService.buildStatement(
                ACCOUNT_ID, USER_ID, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31));
        byte[] pdf = statementService.toPdf(statement);

        assertEquals("%PDF-", new String(pdf, 0, 5, java.nio.charset.StandardCharsets.US_ASCII));
        assertTrue(pdf.length > 500);
    }

    @Test
    void buildStatement_foreignAccount_returns404() {
        when(accountRepository.existsByIdAndUserId(ACCOUNT_ID, "user-2")).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> statementService.buildStatement(
                ACCOUNT_ID, "user-2", LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31)));
    }

    @Test
    void buildStatement_fromAfterTo_returns400() {
        assertThrows(InvalidRequestException.class, () -> statementService.buildStatement(
                ACCOUNT_ID, USER_ID, LocalDate.of(2026, 12, 31), LocalDate.of(2026, 12, 1)));
    }

    @Test
    void buildStatement_rangeOverAYear_returns400() {
        assertThrows(InvalidRequestException.class, () -> statementService.buildStatement(
                ACCOUNT_ID, USER_ID, LocalDate.of(2025, 1, 1), LocalDate.of(2026, 12, 31)));
    }

    @Test
    void buildStatement_missingDates_returns400() {
        assertThrows(InvalidRequestException.class, () -> statementService.buildStatement(
                ACCOUNT_ID, USER_ID, null, LocalDate.of(2026, 12, 31)));
    }
}
