package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import com.example.banking.dto.AuditLogResponse;
import com.example.banking.dto.PageResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.AuditLog;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.AuditLogRepository;

@ExtendWith(MockitoExtension.class)
class AuditLogServiceTest {

    @Mock
    private AuditLogRepository auditLogRepository;

    @Mock
    private AccountRepository accountRepository;

    private AuditLogService auditLogService;

    @BeforeEach
    void setUp() {
        auditLogService = new AuditLogService(auditLogRepository, accountRepository);
    }

    private AuditLog entry() {
        return new AuditLog("user-1", "acc-1", TransactionType.DEPOSIT, new BigDecimal("500.00"),
                new BigDecimal("1500.00"), "salary", null);
    }

    @Test
    void record_savesEntryWithAllFields() {
        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);

        auditLogService.record("user-1", "acc-1", TransactionType.DEPOSIT, new BigDecimal("500.00"),
                new BigDecimal("1500.00"), "salary", null);

        verify(auditLogRepository).save(captor.capture());
        AuditLog saved = captor.getValue();
        assertEquals("user-1", saved.getUserId());
        assertEquals("acc-1", saved.getAccountId());
        assertEquals(TransactionType.DEPOSIT, saved.getType());
        assertEquals(new BigDecimal("500.00"), saved.getAmount());
        assertEquals(new BigDecimal("1500.00"), saved.getBalanceAfter());
        assertEquals("salary", saved.getDescription());
        assertNull(saved.getToAccountId());
    }

    @Test
    void findByAccountId_returnsPageMappedToResponses() {
        when(accountRepository.existsByIdAndUserId("acc-1", "user-1")).thenReturn(true);
        when(auditLogRepository.findByAccountId(any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(entry())));

        PageResponse<AuditLogResponse> result = auditLogService.findByAccountId("acc-1", "user-1", 0, 20);

        assertEquals(1, result.totalElements());
        assertEquals(1, result.content().size());
        assertEquals(TransactionType.DEPOSIT, result.content().get(0).type());
    }

    @Test
    void findByAccountId_foreignAccount_returns404() {
        when(accountRepository.existsByIdAndUserId("acc-1", "user-2")).thenReturn(false);

        assertThrows(ResourceNotFoundException.class,
                () -> auditLogService.findByAccountId("acc-1", "user-2", 0, 20));
    }

    @Test
    void findByAccountId_negativePage_returns400() {
        assertThrows(InvalidRequestException.class,
                () -> auditLogService.findByAccountId("acc-1", "user-1", -1, 20));
    }

    @Test
    void findByAccountId_sizeZero_returns400() {
        assertThrows(InvalidRequestException.class,
                () -> auditLogService.findByAccountId("acc-1", "user-1", 0, 0));
    }

    @Test
    void findByAccountId_sizeOver100_returns400() {
        assertThrows(InvalidRequestException.class,
                () -> auditLogService.findByAccountId("acc-1", "user-1", 0, 101));
    }
}
