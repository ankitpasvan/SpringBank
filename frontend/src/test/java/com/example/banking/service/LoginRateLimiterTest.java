package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

import com.example.banking.exception.RateLimitExceededException;


class LoginRateLimiterTest {

    @Test
    void allowsUpToMaxAttempts_thenBlocks() {
        LoginRateLimiter limiter = new LoginRateLimiter(3, 60_000L);

        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");

        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));
    }

    @Test
    void differentIp_hasItsOwnBucket() {
        LoginRateLimiter limiter = new LoginRateLimiter(2, 60_000L);

        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));

        // Another address is unaffected by the first one's failures.
        assertDoesNotThrow(() -> limiter.checkAllowed("5.6.7.8"));
    }

    @Test
    void windowExpiry_freesTheBucket() throws InterruptedException {
        LoginRateLimiter limiter = new LoginRateLimiter(1, 50L);

        limiter.checkAllowed("1.2.3.4");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));

        Thread.sleep(80);

        assertDoesNotThrow(() -> limiter.checkAllowed("1.2.3.4"));
    }

    @Test
    void invalidConfiguration_isRejectedAtStartup() {
        assertThrows(IllegalStateException.class, () -> new LoginRateLimiter(0, 60_000L));
        assertThrows(IllegalStateException.class, () -> new LoginRateLimiter(3, 0L));
    }
}
