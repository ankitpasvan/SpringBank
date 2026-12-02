package com.example.banking.dto;

import jakarta.validation.constraints.NotNull;

/** Body for PUT /api/scheduled-transfers/{id}/active — pause or resume. */
public record ActiveRequest(
        @NotNull(message = "active is required")
        Boolean active) {
}
