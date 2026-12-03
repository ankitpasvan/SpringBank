package com.example.banking.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.banking.assistant.AssistantToolService.SpendingSummary;
import com.example.banking.dto.AccountResponse;
import com.example.banking.dto.BeneficiaryResponse;
import com.example.banking.dto.PageResponse;
import com.example.banking.dto.PotResponse;
import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.dto.TransactionResponse;
import com.example.banking.model.AccountType;
import com.example.banking.model.ScheduleFrequency;
import com.example.banking.model.Transaction;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.TransactionSearchRepository;
import com.example.banking.service.AccountService;
import com.example.banking.service.BeneficiaryService;
import com.example.banking.service.SavingsPotService;
import com.example.banking.service.ScheduledTransferService;
import com.example.banking.service.TransactionHistoryService;

@ExtendWith(MockitoExtension.class)
class AssistantToolServiceTest {

    @Mock
    private AccountService accountService;
    @Mock
    private TransactionHistoryService transactionHistoryService;
    @Mock
    private TransactionSearchRepository transactionSearchRepository;
    @Mock
    private SavingsPotService savingsPotService;
    @Mock
    private ScheduledTransferService scheduledTransferService;
    @Mock
    private BeneficiaryService beneficiaryService;

    private AssistantToolService tools() {
        return new AssistantToolService(accountService, transactionHistoryService,
                transactionSearchRepository, savingsPotService, scheduledTransferService,
                beneficiaryService);
    }

    private AccountResponse savings() {
        return new AccountResponse("acc-1", "777777777777", "user-1", AccountType.SAVINGS,
                new BigDecimal("32100.00"), Instant.now(), Instant.now());
    }

    private AccountResponse current() {
        return new AccountResponse("acc-2", "888888888888", "user-1", AccountType.CURRENT,
                new BigDecimal("16150.00"), Instant.now(), Instant.now());
    }

    @Test
    void balances_returnsUserAccounts() {
        when(accountService.getByUserId("user-1")).thenReturn(List.of(savings(), current()));

        assertEquals(2, tools().balances("user-1").size());
    }

    @Test
    void recentTransactions_mergesAccountsAndLimits() {
        when(accountService.getByUserId("user-1")).thenReturn(List.of(savings(), current()));
        TransactionResponse one = new TransactionResponse("tx-1", "acc-1", TransactionType.DEPOSIT,
                new BigDecimal("5000.00"), new BigDecimal("5000.00"), "Salary", Instant.now());
        TransactionResponse two = new TransactionResponse("tx-2", "acc-2", TransactionType.WITHDRAWAL,
                new BigDecimal("800.00"), new BigDecimal("800.00"), "ATM withdrawal", Instant.now());
        when(transactionHistoryService.getHistory(eq("acc-1"), eq("user-1"), any(), any(), any(), any(), eq(0), eq(10)))
                .thenReturn(new PageResponse<>(List.of(one), 0, 10, 1, 1));
        when(transactionHistoryService.getHistory(eq("acc-2"), eq("user-1"), any(), any(), any(), any(), eq(0), eq(10)))
                .thenReturn(new PageResponse<>(List.of(two), 0, 10, 1, 1));

        List<TransactionResponse> rows = tools().recentTransactions("user-1", 8);

        assertEquals(2, rows.size());
        assertTrue(rows.stream().map(TransactionResponse::description).toList()
                .containsAll(List.of("Salary", "ATM withdrawal")));
    }

    @Test
    void spendingThisMonth_totalsAndExcludesPots() {
        // createdAt is "now", so every row falls in the current calendar month.
        when(accountService.getByUserId("user-1")).thenReturn(List.of(savings()));
        List<Transaction> rows = List.of(
                new Transaction("acc-1", TransactionType.TRANSFER_OUT, new BigDecimal("3000.00"),
                        new BigDecimal("29100.00"), "Groceries"),
                new Transaction("acc-1", TransactionType.TRANSFER_OUT, new BigDecimal("900.00"),
                        new BigDecimal("28200.00"), "Uber ride"),
                new Transaction("acc-1", TransactionType.TRANSFER_OUT, new BigDecimal("600.00"),
                        new BigDecimal("27600.00"), "Netflix"),
                new Transaction("acc-1", TransactionType.TRANSFER_OUT, new BigDecimal("1200.00"),
                        new BigDecimal("26400.00"), "Rent"),
                new Transaction("acc-1", TransactionType.DEPOSIT, new BigDecimal("5000.00"),
                        new BigDecimal("31400.00"), "Salary"),
                new Transaction("acc-1", TransactionType.WITHDRAWAL, new BigDecimal("1000.00"),
                        new BigDecimal("30400.00"), "Pot deposit: Holiday"));
        when(transactionSearchRepository.searchAll(eq("acc-1"), any(), any())).thenReturn(rows);

        SpendingSummary summary = tools().spendingThisMonth("user-1");

        assertEquals(new BigDecimal("5700.00"), summary.spent());
        assertEquals(new BigDecimal("5000.00"), summary.received());
        assertEquals(4, summary.spentCount());
        assertEquals(1, summary.receivedCount());
        assertEquals("food", summary.topCategory().id());
        assertEquals(new BigDecimal("3000.00"), summary.topCategory().amount());
        assertEquals("Groceries", summary.biggest().description());
        // The pot deposit is a move, not spending: no Savings Pots row.
        assertTrue(summary.breakdown().stream().noneMatch(c -> c.id().equals("pots")));
    }

    @Test
    void findOwnAccount_byTypeAndLast4() {
        when(accountService.getByUserId("user-1")).thenReturn(List.of(savings(), current()));

        assertEquals("acc-1", tools().findOwnAccount("user-1", "savings").orElseThrow().id());
        assertEquals("acc-2", tools().findOwnAccount("user-1", "current").orElseThrow().id());
        assertEquals("acc-1", tools().findOwnAccount("user-1", "7777").orElseThrow().id());
        assertTrue(tools().findOwnAccount("user-1", "9999").isEmpty());
    }

    @Test
    void findBeneficiary_byNickname() {
        BeneficiaryResponse rahul = new BeneficiaryResponse("ben-1", "Rahul", "Rahul Kumar", "INR",
                "India", "123456789012", null, "State Bank", null, true, Instant.now(), Instant.now());
        when(beneficiaryService.list("user-1")).thenReturn(List.of(rahul));

        assertEquals("ben-1", tools().findBeneficiary("user-1", "rahul").orElseThrow().id());
        assertTrue(tools().findBeneficiary("user-1", "priya").isEmpty());
    }

    @Test
    void potsSchedulesBeneficiaries_delegate() {
        PotResponse pot = new PotResponse("pot-1", "Holiday", "INR", new BigDecimal("50000.00"),
                new BigDecimal("15000.00"), "target", null, null, Instant.now(), Instant.now());
        when(savingsPotService.list("user-1")).thenReturn(List.of(pot));
        ScheduledTransferResponse schedule = new ScheduledTransferResponse("sch-1", "acc-1", "777777777777",
                "acc-2", "888888888888", new BigDecimal("1000.00"), "Rent", ScheduleFrequency.MONTHLY,
                java.time.LocalDate.now().plusDays(1), true, Instant.now(), Instant.now());
        when(scheduledTransferService.list("user-1")).thenReturn(List.of(schedule));
        when(beneficiaryService.list("user-1")).thenReturn(List.of());

        assertEquals(1, tools().pots("user-1").size());
        assertEquals(1, tools().schedules("user-1").size());
        assertEquals(0, tools().beneficiaries("user-1").size());
    }
}
