package com.example.banking.service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.example.banking.exception.RateLimitExceededException;


/**
 * In-memory, per-IP rate limiting for the login endpoint: at most N login
 * attempts from one IP address inside a sliding window. This is the abuse
 * layer - it stops distributed password guessing - while the per-account
 * lockout in UserService is the account-protection layer. In-memory is
 * correct for this single-instance app; Phase 2 moves the counters to Redis.
 */
@Component
public class LoginRateLimiter {

    private final int maxAttempts;
    private final long windowMs;
    private final ConcurrentHashMap<String, Deque<Instant>> attemptsByIp = new ConcurrentHashMap<>();

    public LoginRateLimiter(@Value("${security.login-rate-limit.max-attempts:20}") int maxAttempts,
                            @Value("${security.login-rate-limit.window-ms:900000}") long windowMs) {
        if (maxAttempts <= 0) {
            throw new IllegalStateException("security.login-rate-limit.max-attempts must be positive");
        }
        if (windowMs <= 0) {
            throw new IllegalStateException("security.login-rate-limit.window-ms must be positive");
        }
        this.maxAttempts = maxAttempts;
        this.windowMs = windowMs;
    }

    /**
     * Records one login attempt from this IP and throws if the IP is over its
     * allowance. Call this BEFORE checking the credentials, so a blocked IP
     * cannot even test passwords.
     *
     * @throws RateLimitExceededException when the IP has used up its window
     */
    public void checkAllowed(String clientIp) {
        Instant now = Instant.now();
        Instant cutoff = now.minusMillis(windowMs);
        Deque<Instant> attempts = attemptsByIp.computeIfAbsent(clientIp, key -> new ArrayDeque<>());
        synchronized (attempts) {
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
                attempts.pollFirst();
            }
            if (attempts.size() >= maxAttempts) {
                throw new RateLimitExceededException(maxAttempts, windowMs);
            }
            attempts.addLast(now);
        }
    }
}
