package com.example.banking.assistant;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AssistantRequest(
        @NotBlank(message = "Message must not be blank")
        @Size(max = 500, message = "Message must be at most 500 characters")
        String message) {
}
