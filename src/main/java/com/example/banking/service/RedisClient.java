package com.example.banking.service;

import java.time.Duration;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;


/**
 * The one place the app talks to Redis. Redis is a fast-path cache only -
 * the database stays the record of truth - so every method here fails soft:
 * when Redis is disabled, down, or slow, the call returns "no value" and the
 * caller falls back to the database / in-memory behaviour. Nothing in the
 * app may depend on Redis being up.
 *
 * After a failed call, Redis is skipped for a short cooldown (circuit
 * breaker), so a dead server costs one short timeout and then nothing until
 * the cooldown passes.
 */
@Component
public class RedisClient {

    private static final Logger log = LoggerFactory.getLogger(RedisClient.class);

    private final StringRedisTemplate redis;
    private final boolean enabled;
    private final long unavailableCooldownMs;
    private volatile long unavailableUntilMs = 0;

    public RedisClient(StringRedisTemplate redis,
                       @Value("${springbank.redis.enabled:true}") boolean enabled,
                       @Value("${springbank.redis.unavailable-cooldown-ms:10000}") long unavailableCooldownMs) {
        this.redis = redis;
        this.enabled = enabled;
        this.unavailableCooldownMs = unavailableCooldownMs;
    }

    /** False when Redis is disabled or inside the post-failure cooldown. */
    public boolean isUsable() {
        return enabled && System.currentTimeMillis() >= unavailableUntilMs;
    }

    public Optional<String> get(String key) {
        if (!isUsable()) {
            return Optional.empty();
        }
        try {
            return Optional.ofNullable(redis.opsForValue().get(key));
        } catch (DataAccessException ex) {
            markUnavailable(ex);
            return Optional.empty();
        }
    }

    public void set(String key, String value, Duration ttl) {
        if (!isUsable()) {
            return;
        }
        try {
            redis.opsForValue().set(key, value, ttl);
        } catch (DataAccessException ex) {
            markUnavailable(ex);
        }
    }

    /**
     * Atomically increments a counter, setting the TTL when the key is first
     * created (fixed window). Returns null when Redis is unusable - the
     * caller must fall back, not treat null as "allowed".
     */
    public Long increment(String key, Duration ttl) {
        if (!isUsable()) {
            return null;
        }
        try {
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redis.expire(key, ttl);
            }
            return count;
        } catch (DataAccessException ex) {
            markUnavailable(ex);
            return null;
        }
    }

    private void markUnavailable(DataAccessException ex) {
        unavailableUntilMs = System.currentTimeMillis() + unavailableCooldownMs;
        log.warn("Redis unavailable, falling back (skipping Redis for {} ms): {}",
                unavailableCooldownMs, ex.getMessage());
    }
}
