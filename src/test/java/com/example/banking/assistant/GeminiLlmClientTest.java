package com.example.banking.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.ObjectMapper;

class GeminiLlmClientTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private GeminiLlmClient client(String apiKey) {
        return new GeminiLlmClient(apiKey, "gemini-2.0-flash");
    }

    @Test
    void isConfigured_falseWithoutKey() {
        assertFalse(client("").isConfigured());
        assertFalse(client("   ").isConfigured());
        assertTrue(client("key-123").isConfigured());
    }

    @Test
    void parseClassifyJson_readsToolAmountTarget() {
        String gemini = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":"
                + "\"{\\\"tool\\\": \\\"transfer_draft\\\", \\\"amount\\\": 500, \\\"target\\\": \\\"current\\\"}\"}]}}]}";

        LlmClient.ClassifyResult result = GeminiLlmClient.parseClassifyJson(gemini, mapper);

        assertEquals("transfer_draft", result.tool());
        assertEquals(new BigDecimal("500"), result.amount());
        assertEquals("current", result.target());
    }

    @Test
    void parseClassifyJson_brokenOutputMeansNone() {
        assertEquals("none",
                GeminiLlmClient.parseClassifyJson("{\"candidates\":[]}", mapper).tool());
        assertEquals("none",
                GeminiLlmClient.parseClassifyJson("not json at all", mapper).tool());
    }

    @Test
    void extractText_joinsParts() {
        String gemini = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Hello \"},{\"text\":\"there\"}]}}]}";

        assertEquals("Hello there", GeminiLlmClient.extractText(gemini, mapper));
    }

    @Test
    void extractText_emptyThrows() {
        assertThrows(IllegalStateException.class,
                () -> GeminiLlmClient.extractText("{\"candidates\":[]}", mapper));
    }
}
