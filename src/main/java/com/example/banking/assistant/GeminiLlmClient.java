package com.example.banking.assistant;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Gemini (Google AI Studio) implementation of {@link LlmClient}, over the
 * plain REST API - no extra SDK dependency. Free tier is enough for a demo;
 * the model is configurable via {@code GEMINI_MODEL}.
 *
 * Two calls, both with temperature pinned low so the model stays factual:
 * <ol>
 *   <li>classify - JSON-only, picks one tool (or "none");</li>
 *   <li>compose - plain text, phrases the answer from the tool results.</li>
 * </ol>
 * A failed call throws (RestClientException / IllegalStateException) and
 * the service falls back to the local answer - the chat never depends on
 * Google being reachable.
 */
@Component
public class GeminiLlmClient implements LlmClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiLlmClient.class);

    static final String CLASSIFY_INSTRUCTIONS = """
            You route a banking assistant's question to exactly one tool.
            Tools: balances, recent_transactions, spending_summary, pots, scheduled_transfers, beneficiaries, transfer_draft, help, greeting, none.
            - balances: "what is my balance", "how much money do I have".
            - recent_transactions: "show my recent transactions", "what did I spend on".
            - spending_summary: "how much did I spend this month", "spending by category".
            - pots: "my savings pots", "how much is in my Holiday pot".
            - scheduled_transfers: "my scheduled transfers", "what repeats every month".
            - beneficiaries: "who are my beneficiaries", "list saved people".
            - transfer_draft: moving money, e.g. "send 500 to my current account" - include amount (number, no currency symbol) and target (the words after "to", e.g. "current", "savings", or a person's name).
            - help: "how do I ...", "what can you do".
            - greeting: hi, hello, namaste.
            - none: anything else, or a question no tool can answer (loans, cards, interest, investing, other banks).
            Reply with ONLY this JSON object, no other text: {"tool": "<name>", "amount": <number or null>, "target": "<text or null>"}.""";

    static final String COMPOSE_INSTRUCTIONS = """
            You are SpringBank's AI assistant. Answer the user's question using ONLY the tool results below.
            Rules: never invent a number, balance, date or name - if it is not in the tool results, say you do not have it. Amounts are in Indian rupees; write them like ₹1,250.00. Keep the answer short, in simple English, at most 5 short lines. Do not claim SpringBank is a real bank, do not offer loans, cards, interest or investing, and never say money was sent - the assistant only prepares drafts, the user confirms them.""";

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final RestClient restClient;
    private final String apiKey;
    private final String model;

    public GeminiLlmClient(@Value("${springbank.assistant.gemini.api-key:}") String apiKey,
                           @Value("${springbank.assistant.gemini.model:gemini-2.0-flash}") String model) {
        // Built directly: Boot does not expose a RestClient.Builder bean in
        // this setup, and the client must work with no other configuration.
        // (Same approach as MailConfig, which builds its JavaMailSender.)
        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com")
                .build();
        this.apiKey = apiKey;
        this.model = model;
    }

    @Override
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public ClassifyResult classify(String userMessage) {
        String json = generate(CLASSIFY_INSTRUCTIONS + "\n\nUser: " + userMessage, true);
        return parseClassifyJson(json, MAPPER);
    }

    @Override
    public String compose(String userMessage, String toolResultsJson) {
        String prompt = COMPOSE_INSTRUCTIONS + "\n\nUser: " + userMessage
                + "\n\nTool results:\n" + toolResultsJson;
        return extractText(generate(prompt, false), MAPPER);
    }

    private String generate(String prompt, boolean jsonMode) {
        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", jsonMode
                        ? Map.of("responseMimeType", "application/json", "temperature", 0)
                        : Map.of("temperature", 0.3));
        String response = restClient.post()
                .uri("/v1beta/models/{model}:generateContent", model)
                .header("x-goog-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);
        if (response == null || response.isBlank()) {
            throw new IllegalStateException("Empty response from the AI service");
        }
        return response;
    }

    /** Parses the model's classify JSON; unknown or broken output means "none". */
    static ClassifyResult parseClassifyJson(String rawJson, ObjectMapper mapper) {
        try {
            String text = extractText(rawJson, mapper);
            JsonNode node = mapper.readTree(text);
            String tool = node.path("tool").asText("none");
            BigDecimal amount = node.hasNonNull("amount") && node.path("amount").isNumber()
                    ? node.path("amount").decimalValue() : null;
            String target = node.hasNonNull("target") ? node.path("target").asText(null) : null;
            return new ClassifyResult(tool, amount, target);
        } catch (JacksonException | IllegalStateException ex) {
            log.warn("Could not parse the AI classify response, treating as no match");
            return new ClassifyResult("none", null, null);
        }
    }

    /** The model's reply text: candidates[0].content.parts[].text joined. */
    static String extractText(String rawJson, ObjectMapper mapper) {
        try {
            JsonNode root = mapper.readTree(rawJson);
            JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
            StringBuilder out = new StringBuilder();
            for (JsonNode part : parts) {
                if (part.hasNonNull("text")) {
                    out.append(part.path("text").asText());
                }
            }
            String text = out.toString().trim();
            if (text.isEmpty()) {
                throw new IllegalStateException("Empty response from the AI service");
            }
            return text;
        } catch (JacksonException ex) {
            throw new IllegalStateException("Could not read the AI service response", ex);
        }
    }
}
