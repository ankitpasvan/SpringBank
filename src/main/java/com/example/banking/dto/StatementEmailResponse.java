package com.example.banking.dto;

import java.time.LocalDate;


/** Result of POST /api/accounts/{accountId}/statement/email. */
public record StatementEmailResponse(
        String email,
        String format,
        LocalDate from,
        LocalDate to,
        int transactions
) {
}
