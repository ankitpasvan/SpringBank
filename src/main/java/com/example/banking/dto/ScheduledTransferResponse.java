package com.example.banking.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.example.banking.model.ScheduleFrequency;

/**
 * A standing instruction, with the 12-digit account numbers included so the
 * UI can show "Savings •••• 4821 → Current •••• 9034" without a second call.
 */
public record ScheduledTransferResponse(
        String id,
        String fromAccountId,
        String fromAccountNumber,
        String toAccountId,
        String toAccountNumber,
        BigDecimal amount,
        String description,
        ScheduleFrequency frequency,
        LocalDate nextRunDate,
        boolean active,
        Instant createdAt,
        Instant updatedAt) {
}
