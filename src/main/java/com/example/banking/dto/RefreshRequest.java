package com.example.banking.dto;

import jakarta.validation.constraints.NotBlank;


/** Body of POST /api/auth/refresh and (optionally) POST /api/auth/logout. */
public record RefreshRequest(

        @NotBlank(message = "Refresh token is required")
        String refreshToken) {

    // Records auto-generate toString() with ALL fields. Override it so the
    // token can never leak into logs by accident.
    @Override
    public String toString() {
        return "RefreshRequest[refreshToken=<redacted>]";
    }
}
