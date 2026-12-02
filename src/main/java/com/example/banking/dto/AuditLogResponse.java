package com.example.banking.dto;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.banking.model.AuditLog;
import com.example.banking.model.TransactionType;

public record AuditLogResponse(
        String id,
        String userId,
        String accountId,
        TransactionType type,
        BigDecimal amount,
        BigDecimal balanceAfter,
        String description,
        String toAccountId,
        Instant createdAt
) {

    public static AuditLogResponse from(AuditLog entry) {
        return new AuditLogResponse(
                entry.getId(), entry.getUserId(), entry.getAccountId(), entry.getType(),
                entry.getAmount(), entry.getBalanceAfter(), entry.getDescription(),
                entry.getToAccountId(), entry.getCreatedAt());
    }
}
