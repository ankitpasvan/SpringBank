package com.example.banking.assistant;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

class AssistantRequestTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void blankMessage_isRejected() {
        assertFalse(validator.validate(new AssistantRequest("   ")).isEmpty());
    }

    @Test
    void messageOver500Chars_isRejected() {
        assertFalse(validator.validate(new AssistantRequest("x".repeat(501))).isEmpty());
    }

    @Test
    void messageAtLimit_isAccepted() {
        assertTrue(validator.validate(new AssistantRequest("x".repeat(500))).isEmpty());
        assertTrue(validator.validate(new AssistantRequest("What's my balance?")).isEmpty());
    }
}
