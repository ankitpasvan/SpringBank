package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.banking.dto.PotRequest;
import com.example.banking.dto.PotResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.Account;
import com.example.banking.model.AccountType;
import com.example.banking.model.SavingsPot;
import com.example.banking.model.Transaction;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.AccountBalanceRepository;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.SavingsPotRepository;
import com.example.banking.repository.TransactionRepository;

@ExtendWith(MockitoExtension.class)
class SavingsPotServiceTest {

    @Mock
    private SavingsPotRepository potRepository;

    @Mock
    private AccountBalanceRepository accountBalanceRepository;

    @Mock
    private AccountRepository accountRepository;

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private AuditLogService auditLogService;

    private SavingsPotService potService;

    @BeforeEach
    void setUp() {
        potService = new SavingsPotService(potRepository, accountBalanceRepository, accountRepository,
                transactionRepository, auditLogService);
    }

    private SavingsPot pot() {
        return new SavingsPot("user-1", "Holiday", "INR", new BigDecimal("50000.00"), "plane");
    }

    @Test
    void create_withAutoDeposit_enrolsPot() {
        when(accountRepository.existsByIdAndUserId("acc-1", "user-1")).thenReturn(true);
        when(potRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PotResponse response = potService.create("user-1", new PotRequest(
                "Holiday", "INR", new BigDecimal("50000.00"), "plane",
                new BigDecimal("1000.00"), "acc-1"));

        assertEquals(new BigDecimal("1000.00"), response.autoDepositAmount());
        assertEquals("acc-1", response.autoDepositAccountId());
    }

    @Test
    void create_autoDepositAmountWithoutAccount_throws400() {
        assertThrows(InvalidRequestException.class, () -> potService.create("user-1", new PotRequest(
                "Holiday", "INR", new BigDecimal("50000.00"), "plane",
                new BigDecimal("1000.00"), null)));
    }

    @Test
    void create_autoDepositAccountWithoutAmount_throws400() {
        assertThrows(InvalidRequestException.class, () -> potService.create("user-1", new PotRequest(
                "Holiday", "INR", new BigDecimal("50000.00"), "plane",
                null, "acc-1")));
    }

    @Test
    void create_autoDepositForeignAccount_throws404() {
        when(accountRepository.existsByIdAndUserId("acc-1", "user-1")).thenReturn(false);

        assertThrows(ResourceNotFoundException.class, () -> potService.create("user-1", new PotRequest(
                "Holiday", "INR", new BigDecimal("50000.00"), "plane",
                new BigDecimal("1000.00"), "acc-1")));
    }

    @Test
    void setAutoDeposit_updatesPot() {
        SavingsPot saved = pot();
        when(potRepository.findByIdAndUserId("p-1", "user-1")).thenReturn(Optional.of(saved));
        when(accountRepository.existsByIdAndUserId("acc-1", "user-1")).thenReturn(true);
        when(potRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PotResponse response = potService.setAutoDeposit("user-1", "p-1", "acc-1", new BigDecimal("2000.00"));

        assertEquals(new BigDecimal("2000.00"), response.autoDepositAmount());
        assertEquals("acc-1", response.autoDepositAccountId());
        ArgumentCaptor<SavingsPot> captor = ArgumentCaptor.forClass(SavingsPot.class);
        verify(potRepository).save(captor.capture());
        assertEquals(new BigDecimal("2000.00"), captor.getValue().getAutoDepositAmount());
    }

    @Test
    void addMoney_writesLedgerAndAuditRows() {
        SavingsPot saved = pot();
        Account updated = new Account("777777777777", "user-1", AccountType.SAVINGS,
                new BigDecimal("4000.00"));
        when(potRepository.findByIdAndUserId("p-1", "user-1")).thenReturn(Optional.of(saved));
        when(accountBalanceRepository.withdraw("acc-1", "user-1", new BigDecimal("1000.00")))
                .thenReturn(Optional.of(updated));
        when(potRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PotResponse response = potService.addMoney("user-1", "p-1", "acc-1", new BigDecimal("1000.00"));

        assertEquals(new BigDecimal("1000.00"), response.balance());
        ArgumentCaptor<Transaction> txCaptor = ArgumentCaptor.forClass(Transaction.class);
        verify(transactionRepository).save(txCaptor.capture());
        Transaction tx = txCaptor.getValue();
        assertEquals(TransactionType.WITHDRAWAL, tx.getType());
        assertEquals(new BigDecimal("1000.00"), tx.getAmount());
        assertEquals(new BigDecimal("4000.00"), tx.getBalanceAfter());
        assertEquals("Pot deposit: Holiday", tx.getDescription());
        verify(auditLogService).record("user-1", "acc-1", TransactionType.WITHDRAWAL,
                new BigDecimal("1000.00"), new BigDecimal("4000.00"), "Pot deposit: Holiday", null);
    }

    @Test
    void withdrawMoney_writesLedgerAndAuditRows() {
        SavingsPot saved = pot();
        saved.setBalance(new BigDecimal("1000.00"));
        Account updated = new Account("777777777777", "user-1", AccountType.SAVINGS,
                new BigDecimal("6000.00"));
        when(potRepository.findByIdAndUserId("p-1", "user-1")).thenReturn(Optional.of(saved));
        when(accountBalanceRepository.deposit("acc-1", "user-1", new BigDecimal("400.00")))
                .thenReturn(Optional.of(updated));
        when(potRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PotResponse response = potService.withdrawMoney("user-1", "p-1", "acc-1", new BigDecimal("400.00"));

        assertEquals(new BigDecimal("600.00"), response.balance());
        ArgumentCaptor<Transaction> txCaptor = ArgumentCaptor.forClass(Transaction.class);
        verify(transactionRepository).save(txCaptor.capture());
        Transaction tx = txCaptor.getValue();
        assertEquals(TransactionType.DEPOSIT, tx.getType());
        assertEquals(new BigDecimal("400.00"), tx.getAmount());
        assertEquals(new BigDecimal("6000.00"), tx.getBalanceAfter());
        assertEquals("Pot withdrawal: Holiday", tx.getDescription());
        verify(auditLogService).record("user-1", "acc-1", TransactionType.DEPOSIT,
                new BigDecimal("400.00"), new BigDecimal("6000.00"), "Pot withdrawal: Holiday", null);
    }

    @Test
    void addMoney_insufficientFunds_writesNothing() {
        SavingsPot saved = pot();
        when(potRepository.findByIdAndUserId("p-1", "user-1")).thenReturn(Optional.of(saved));
        when(accountBalanceRepository.withdraw("acc-1", "user-1", new BigDecimal("1000.00")))
                .thenReturn(Optional.empty());

        assertThrows(InvalidRequestException.class,
                () -> potService.addMoney("user-1", "p-1", "acc-1", new BigDecimal("1000.00")));

        verifyNoInteractions(transactionRepository, auditLogService);
    }

    @Test
    void disableAutoDeposit_clearsEnrolment() {
        SavingsPot saved = pot();
        saved.setAutoDepositAmount(new BigDecimal("1000.00"));
        saved.setAutoDepositAccountId("acc-1");
        when(potRepository.findByIdAndUserId("p-1", "user-1")).thenReturn(Optional.of(saved));
        when(potRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        PotResponse response = potService.disableAutoDeposit("user-1", "p-1");

        assertNull(response.autoDepositAmount());
        assertNull(response.autoDepositAccountId());
    }
}
