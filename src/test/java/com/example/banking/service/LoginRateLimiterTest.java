package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.banking.exception.RateLimitExceededException;


@ExtendWith(MockitoExtension.class)
class LoginRateLimiterTest {

    @Mock
    private RedisClient redisClient;

    @BeforeEach
    void redisDownByDefault() {
        // An unstubbed mock would return 0L for increment(), which the limiter
        // would read as "Redis is up, count is 0" - so the in-memory tests must
        // explicitly say Redis is down (null) to exercise the fallback window.
        // Lenient: the Redis-counter test overrides this stub, and the config
        // test never calls increment() at all - neither may fail the suite.
        lenient().when(redisClient.increment(anyString(), any(Duration.class))).thenReturn(null);
    }

    @Test
    void allowsUpToMaxAttempts_thenBlocks() {
        LoginRateLimiter limiter = new LoginRateLimiter(redisClient, 3, 60_000L);

        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");

        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));
    }

    @Test
    void differentIp_hasItsOwnBucket() {
        LoginRateLimiter limiter = new LoginRateLimiter(redisClient, 2, 60_000L);

        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));

        // Another address is unaffected by the first one's failures.
        assertDoesNotThrow(() -> limiter.checkAllowed("5.6.7.8"));
    }

    @Test
    void windowExpiry_freesTheBucket() throws InterruptedException {
        LoginRateLimiter limiter = new LoginRateLimiter(redisClient, 1, 50L);

        limiter.checkAllowed("1.2.3.4");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));

        Thread.sleep(80);

        assertDoesNotThrow(() -> limiter.checkAllowed("1.2.3.4"));
    }

    @Test
    void invalidConfiguration_isRejectedAtStartup() {
        assertThrows(IllegalStateException.class, () -> new LoginRateLimiter(redisClient, 0, 60_000L));
        assertThrows(IllegalStateException.class, () -> new LoginRateLimiter(redisClient, 3, 0L));
    }

    // ---------- Redis-backed counting (Phase 2) ----------

    @Test
    void rateLimit_usesRedisCounter_whenAvailable() {
        LoginRateLimiter limiter = new LoginRateLimiter(redisClient, 3, 60_000L);
        when(redisClient.increment(anyString(), any(Duration.class))).thenReturn(1L, 2L, 3L, 4L);

        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");

        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));
    }

    @Test
    void rateLimit_fallsBackToMemory_whenRedisDown() {
        // Redis returns null when unreachable: the in-memory window takes over.
        LoginRateLimiter limiter = new LoginRateLimiter(redisClient, 3, 60_000L);
        when(redisClient.increment(anyString(), any(Duration.class))).thenReturn(null);

        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");
        limiter.checkAllowed("1.2.3.4");

        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("1.2.3.4"));
    }
}
