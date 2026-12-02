package com.example.banking.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.example.banking.model.ScheduledTransferRunStatus;

/** One attempted run of a scheduled transfer, newest first. */
public record ScheduledTransferRunResponse(
        String id,
        String scheduleId,
        LocalDate runDate,
        ScheduledTransferRunStatus status,
        BigDecimal amount,
        String transactionId,
        String failureReason,
        Instant createdAt) {
}
