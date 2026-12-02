package com.example.banking.repository;

import java.time.Instant;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.banking.model.RevokedToken;

public interface RevokedTokenRepository extends JpaRepository<RevokedToken, String> {

    boolean existsByJti(String jti);

    long deleteByExpiresAtBefore(Instant now);
}
