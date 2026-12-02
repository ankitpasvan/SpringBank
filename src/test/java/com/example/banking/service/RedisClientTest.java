package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;


@ExtendWith(MockitoExtension.class)
class RedisClientTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private ValueOperations<String, String> valueOps;

    private RedisClient client;

    @BeforeEach
    void setUp() {
        // Lenient: the disabled-client test never calls opsForValue().
        lenient().when(redisTemplate.opsForValue()).thenReturn(valueOps);
        client = new RedisClient(redisTemplate, true, 10_000L);
    }

    @Test
    void get_returnsValue_whenRedisHasIt() {
        when(valueOps.get("k")).thenReturn("v");

        assertEquals(Optional.of("v"), client.get("k"));
    }

    @Test
    void get_returnsEmpty_whenKeyMissing() {
        when(valueOps.get("k")).thenReturn(null);

        assertEquals(Optional.empty(), client.get("k"));
    }

    @Test
    void get_returnsEmptyAndSkipsRedisAfterFailure_untilCooldownPasses() {
        when(valueOps.get("k")).thenThrow(new RedisConnectionFailureException("down"));

        assertEquals(Optional.empty(), client.get("k"));
        // Second call inside the cooldown never reaches Redis.
        assertEquals(Optional.empty(), client.get("k"));

        verify(valueOps, times(1)).get("k");
    }

    @Test
    void increment_returnsCount_andSetsExpiryOnFirstUse() {
        when(valueOps.increment("k")).thenReturn(1L);

        assertEquals(1L, client.increment("k", Duration.ofMinutes(15)));

        verify(redisTemplate).expire("k", Duration.ofMinutes(15));
    }

    @Test
    void increment_doesNotResetExpiryOnLaterUses() {
        when(valueOps.increment("k")).thenReturn(2L);

        assertEquals(2L, client.increment("k", Duration.ofMinutes(15)));

        verify(redisTemplate, never()).expire(anyString(), any(Duration.class));
    }

    @Test
    void increment_returnsNull_whenRedisDown() {
        when(valueOps.increment("k")).thenThrow(new RedisConnectionFailureException("down"));

        assertNull(client.increment("k", Duration.ofMinutes(15)));
    }

    @Test
    void disabled_neverTouchesRedis() {
        RedisClient disabled = new RedisClient(redisTemplate, false, 10_000L);

        assertEquals(Optional.empty(), disabled.get("k"));
        assertNull(disabled.increment("k", Duration.ofMinutes(15)));
        disabled.set("k", "v", Duration.ofMinutes(15));

        verify(redisTemplate, never()).opsForValue();
    }
}
