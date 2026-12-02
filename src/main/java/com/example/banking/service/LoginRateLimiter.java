package com.example.banking.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.example.banking.exception.RateLimitExceededException;


/**
 * In-memory + Redis rate limiting for the login endpoint: at most N login
 * attempts from one IP address inside a window. Redis holds one shared
 * counter per IP (survives restarts, works across instances); when Redis is
 * unreachable the in-memory sliding window takes over, so logins never
 * depend on Redis being up. This is the abuse layer - it stops distributed
 * password guessing - while the per-account lockout in UserService is the
 * account-protection layer.
 */
@Component
public class LoginRateLimiter {

    private static final String REDIS_KEY_PREFIX = "login:ratelimit:";

    private final RedisClient redisClient;
    private final int maxAttempts;
    private final long windowMs;
    private final ConcurrentHashMap<String, Deque<Instant>> attemptsByIp = new ConcurrentHashMap<>();

    public LoginRateLimiter(RedisClient redisClient,
                            @Value("${security.login-rate-limit.max-attempts:20}") int maxAttempts,
                            @Value("${security.login-rate-limit.window-ms:900000}") long windowMs) {
        this.redisClient = redisClient;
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
        // Redis first: one shared counter per IP. A null return means Redis is
        // unreachable, not "allowed" - fall through to the in-memory window.
        Long count = redisClient.increment(REDIS_KEY_PREFIX + clientIp, Duration.ofMillis(windowMs));
        if (count != null) {
            if (count > maxAttempts) {
                throw new RateLimitExceededException(maxAttempts, windowMs);
            }
            return;
        }
        checkAllowedInMemory(clientIp);
    }

    private void checkAllowedInMemory(String clientIp) {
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
