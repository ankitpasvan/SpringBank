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
 * Abuse guard for the statement-email endpoint: at most N statement emails
 * per user inside a window. Same shape as the login rate limiter - Redis
 * holds one shared counter per user (survives restarts, works across
 * instances); when Redis is unreachable the in-memory sliding window takes
 * over, so emailing never depends on Redis being up. The endpoint only ever
 * mails the owner's own address, so this guard is about SMTP cost and inbox
 * flooding, not about spam.
 */
@Component
public class StatementEmailRateLimiter {

    private static final String REDIS_KEY_PREFIX = "statement-email:ratelimit:";

    private final RedisClient redisClient;
    private final int maxAttempts;
    private final long windowMs;
    private final ConcurrentHashMap<String, Deque<Instant>> attemptsByUser = new ConcurrentHashMap<>();

    public StatementEmailRateLimiter(RedisClient redisClient,
                                     @Value("${security.statement-email-rate-limit.max-attempts:5}") int maxAttempts,
                                     @Value("${security.statement-email-rate-limit.window-ms:3600000}") long windowMs) {
        this.redisClient = redisClient;
        if (maxAttempts <= 0) {
            throw new IllegalStateException("security.statement-email-rate-limit.max-attempts must be positive");
        }
        if (windowMs <= 0) {
            throw new IllegalStateException("security.statement-email-rate-limit.window-ms must be positive");
        }
        this.maxAttempts = maxAttempts;
        this.windowMs = windowMs;
    }

    /**
     * Records one statement-email request from this user and throws if the
     * user is over their allowance. Call this BEFORE building the statement,
     * so a blocked user cannot even trigger statement generation.
     *
     * @throws RateLimitExceededException when the user has used up their window
     */
    public void checkAllowed(String userId) {
        // Redis first: one shared counter per user. A null return means Redis is
        // unreachable, not "allowed" - fall through to the in-memory window.
        Long count = redisClient.increment(REDIS_KEY_PREFIX + userId, Duration.ofMillis(windowMs));
        if (count != null) {
            if (count > maxAttempts) {
                throw new RateLimitExceededException(
                        "Too many statement emails. Please try again in " + (windowMs / 60000) + " minutes.");
            }
            return;
        }
        checkAllowedInMemory(userId);
    }

    private void checkAllowedInMemory(String userId) {
        Instant now = Instant.now();
        Instant cutoff = now.minusMillis(windowMs);
        Deque<Instant> attempts = attemptsByUser.computeIfAbsent(userId, key -> new ArrayDeque<>());
        synchronized (attempts) {
            while (!attempts.isEmpty() && attempts.peekFirst().isBefore(cutoff)) {
                attempts.pollFirst();
            }
            if (attempts.size() >= maxAttempts) {
                throw new RateLimitExceededException(
                        "Too many statement emails. Please try again in " + (windowMs / 60000) + " minutes.");
            }
            attempts.addLast(now);
        }
    }
}
