package com.example.banking.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.example.banking.model.ScheduleFrequency;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Incoming JSON for POST /api/scheduled-transfers.
 * startDate is optional: when omitted the first run is today.
 */
public record ScheduledTransferRequest(

        @NotBlank(message = "Source account id is required")
        String fromAccountId,

        @NotBlank(message = "Destination account id is required")
        String toAccountId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be at least 0.01")
        @DecimalMax(value = "1000000.00", message = "Amount must not exceed 1000000.00")
        @Digits(integer = 7, fraction = 2, message = "Amount can have at most 2 decimal places")
        BigDecimal amount,

        @Size(max = 100, message = "Description must be at most 100 characters")
        String description,

        @NotNull(message = "Frequency is required")
        ScheduleFrequency frequency,

        LocalDate startDate) {
}
