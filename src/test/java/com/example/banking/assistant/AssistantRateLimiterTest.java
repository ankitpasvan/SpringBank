package com.example.banking.assistant;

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
import com.example.banking.service.RedisClient;

@ExtendWith(MockitoExtension.class)
class AssistantRateLimiterTest {

    @Mock
    private RedisClient redisClient;

    @BeforeEach
    void redisDownByDefault() {
        // An unstubbed mock would return 0L for increment(), which the limiter
        // would read as "Redis is up, count is 0" - so the in-memory tests must
        // explicitly say Redis is down (null) to exercise the fallback window.
        lenient().when(redisClient.increment(anyString(), any(Duration.class))).thenReturn(null);
    }

    @Test
    void allowsUpToMaxAttempts_thenBlocks() {
        AssistantRateLimiter limiter = new AssistantRateLimiter(redisClient, 3, 60_000L);

        limiter.checkAllowed("user-1");
        limiter.checkAllowed("user-1");
        limiter.checkAllowed("user-1");

        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("user-1"));
    }

    @Test
    void differentUser_hasItsOwnBucket() {
        AssistantRateLimiter limiter = new AssistantRateLimiter(redisClient, 2, 60_000L);

        limiter.checkAllowed("user-1");
        limiter.checkAllowed("user-1");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("user-1"));

        // Another user is unaffected by the first one's requests.
        assertDoesNotThrow(() -> limiter.checkAllowed("user-2"));
    }

    @Test
    void windowExpiry_freesTheBucket() throws InterruptedException {
        AssistantRateLimiter limiter = new AssistantRateLimiter(redisClient, 1, 50L);

        limiter.checkAllowed("user-1");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("user-1"));

        Thread.sleep(80);

        assertDoesNotThrow(() -> limiter.checkAllowed("user-1"));
    }

    @Test
    void invalidConfiguration_isRejectedAtStartup() {
        assertThrows(IllegalStateException.class, () -> new AssistantRateLimiter(redisClient, 0, 60_000L));
        assertThrows(IllegalStateException.class, () -> new AssistantRateLimiter(redisClient, 3, 0L));
    }

    @Test
    void rateLimit_usesRedisCounter_whenAvailable() {
        AssistantRateLimiter limiter = new AssistantRateLimiter(redisClient, 3, 60_000L);
        when(redisClient.increment(anyString(), any(Duration.class))).thenReturn(1L, 2L, 3L, 4L);

        limiter.checkAllowed("user-1");
        limiter.checkAllowed("user-1");
        limiter.checkAllowed("user-1");

        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("user-1"));
    }
}
