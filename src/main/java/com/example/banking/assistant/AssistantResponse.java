package com.example.banking.assistant;

import java.util.List;

/**
 * One assistant answer. {@code aiPowered} is true only when an LLM composed
 * the reply - the local mode answers from templates over the same tool data.
 * {@code notice} carries a one-line caveat when one applies (for example,
 * the LLM was unavailable and the local mode answered instead).
 */
public record AssistantResponse(
        String reply,
        List<String> toolsUsed,
        TransferDraft draft,
        boolean aiPowered,
        String notice) {
}
