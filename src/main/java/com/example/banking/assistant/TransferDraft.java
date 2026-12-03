package com.example.banking.assistant;

import java.math.BigDecimal;

/**
 * A transfer the assistant prepared but did NOT execute. The chat UI shows
 * it as a review card; the user opens the Transfer page, reviews the
 * prefilled values, and confirms there. Nothing moves until they do.
 * {@code toAccountNumber} is masked (last 4 digits only) - the Transfer page
 * needs only {@code toAccountId} to prefill.
 */
public record TransferDraft(
        String toAccountId,
        String toAccountNumber,
        String toName,
        BigDecimal amount,
        String description) {
}
