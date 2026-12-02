package com.example.banking.dto;


public record LoginResponse(String token, String refreshToken, UserResponse user) {
}
