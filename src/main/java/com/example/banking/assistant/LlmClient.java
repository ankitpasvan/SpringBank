package com.example.banking.assistant;

import java.math.BigDecimal;

/**
 * The one place the app talks to a language model. The assistant works
 * without any LLM (local mode): this client is only consulted when it
 * reports {@link #isConfigured()}, and every call is allowed to fail - the
 * service falls back to the deterministic local answer.
 *
 * The model never sees credentials, tokens, passwords or full account
 * numbers. Classification gets only the user's message; composition gets
 * the message plus the tool results (descriptions, amounts, masked account
 * numbers). The model never decides whether money moves.
 */
public interface LlmClient {

    record ClassifyResult(String tool, BigDecimal amount, String target) {
    }

    /** False when no API key is configured - the assistant then runs locally. */
    boolean isConfigured();

    /**
     * Which grounded tool answers this message, if any. The model must
     * return only a tool name from the catalogue (or "none"); the service
     * executes the tool itself, so the model can never invent data.
     */
    ClassifyResult classify(String userMessage);

    /**
     * Drafts the final reply from the user's message and the tool results
     * (JSON). The prompt forbids inventing numbers: anything not in the
     * tool results must be reported as unknown.
     */
    String compose(String userMessage, String toolResultsJson);
}
