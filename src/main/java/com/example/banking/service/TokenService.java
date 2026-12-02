package com.example.banking.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.exception.InvalidTokenException;
import com.example.banking.model.RefreshToken;
import com.example.banking.model.RevokedToken;
import com.example.banking.repository.RefreshTokenRepository;
import com.example.banking.repository.RevokedTokenRepository;


/**
 * Owns the lifecycle of refresh tokens and the access-token denylist.
 * This is the database-backed record of truth for both; Phase 2 adds a
 * Redis fast-path in front of it, but the database stays authoritative.
 */
@Service
public class TokenService {

    private static final Logger log = LoggerFactory.getLogger(TokenService.class);

    // Redis key prefix for the access-token denylist fast-path.
    private static final String DENYLIST_KEY_PREFIX = "revoked:jti:";

    private final RefreshTokenRepository refreshTokenRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final RedisClient redisClient;
    private final long refreshExpirationMs;

    public TokenService(RefreshTokenRepository refreshTokenRepository,
                        RevokedTokenRepository revokedTokenRepository,
                        RedisClient redisClient,
                        @Value("${jwt.refresh-expiration-ms:604800000}") long refreshExpirationMs) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.redisClient = redisClient;
        if (refreshExpirationMs <= 0) {
            throw new IllegalStateException("jwt.refresh-expiration-ms must be a positive number of milliseconds");
        }
        this.refreshExpirationMs = refreshExpirationMs;
    }

    /**
     * Creates a refresh token and returns the RAW value - the only time it is
     * ever visible. Only its SHA-256 hash is stored.
     */
    public String createRefreshToken(String userId) {
        String rawToken = UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "");
        RefreshToken record = new RefreshToken(userId, sha256Hex(rawToken),
                Instant.now().plusMillis(refreshExpirationMs));
        refreshTokenRepository.save(record);
        log.info("Refresh token created for userId={}", userId);
        return rawToken;
    }

    /** Result of a rotation: who the token belonged to, and the replacement token. */
    public record RotationResult(String userId, String newRefreshToken) {
    }

    /**
     * Validates a refresh token and rotates it: the old token is revoked and a
     * fresh one is issued. Rotation means a stolen refresh token is only usable
     * once - the legitimate client's next refresh revokes the stolen copy, and
     * reusing an already-rotated token is itself proof of theft.
     *
     * @throws InvalidTokenException if the token is unknown, revoked, or expired
     */
    @Transactional
    public RotationResult rotateRefreshToken(String rawToken) {
        RefreshToken record = refreshTokenRepository.findByTokenHash(sha256Hex(rawToken))
                .orElseThrow(() -> new InvalidTokenException("Refresh token is invalid"));
        if (record.isRevoked()) {
            throw new InvalidTokenException("Refresh token has been revoked");
        }
        if (record.getExpiresAt().isBefore(Instant.now())) {
            throw new InvalidTokenException("Refresh token has expired");
        }
        record.setRevoked(true);
        refreshTokenRepository.save(record);
        String newRawToken = createRefreshToken(record.getUserId());
        log.info("Refresh token rotated for userId={}", record.getUserId());
        return new RotationResult(record.getUserId(), newRawToken);
    }

    /** Revokes one refresh token. Unknown tokens are ignored: logout must not leak whether a token existed. */
    public void revokeRefreshToken(String rawToken) {
        refreshTokenRepository.findByTokenHash(sha256Hex(rawToken)).ifPresent(record -> {
            if (!record.isRevoked()) {
                record.setRevoked(true);
                refreshTokenRepository.save(record);
            }
        });
    }

    /** Ends every session of a user (used on password change). */
    public void revokeAllRefreshTokens(String userId) {
        List<RefreshToken> tokens = refreshTokenRepository.findByUserIdAndRevokedFalse(userId);
        tokens.forEach(token -> token.setRevoked(true));
        refreshTokenRepository.saveAll(tokens);
        log.info("Revoked {} refresh tokens for userId={}", tokens.size(), userId);
    }

    /**
     * Puts an access token's JTI on the denylist until the token would have expired.
     * Written to Redis (fast-path, TTL = the token's remaining life) AND to the
     * database (record of truth) - either one alone is enough to reject the token.
     */
    public void revokeAccessToken(String jti, Instant expiresAt) {
        if (jti == null || expiresAt == null) {
            // Tokens issued before Phase 1 carry no JTI; there is nothing to deny.
            return;
        }
        Duration remaining = Duration.between(Instant.now(), expiresAt);
        if (!remaining.isNegative() && !remaining.isZero()) {
            redisClient.set(DENYLIST_KEY_PREFIX + jti, "1", remaining);
        }
        if (!revokedTokenRepository.existsByJti(jti)) {
            revokedTokenRepository.save(new RevokedToken(jti, expiresAt));
            log.info("Access token revoked, jti={}", jti);
        }
    }

    /**
     * True if this access token's JTI is on the denylist. Redis is checked first;
     * on a Redis miss (or when Redis is down) the database decides.
     */
    public boolean isAccessTokenRevoked(String jti) {
        if (jti == null) {
            return false;
        }
        if (redisClient.get(DENYLIST_KEY_PREFIX + jti).isPresent()) {
            return true;
        }
        return revokedTokenRepository.existsByJti(jti);
    }

    /** Deletes expired refresh tokens and denylist entries that can no longer match a live token. */
    @Scheduled(fixedDelayString = "${security.token-cleanup-interval-ms:3600000}")
    @Transactional
    public void cleanupExpiredTokens() {
        Instant now = Instant.now();
        long refreshDeleted = refreshTokenRepository.deleteByExpiresAtBefore(now);
        long revokedDeleted = revokedTokenRepository.deleteByExpiresAtBefore(now);
        if (refreshDeleted > 0 || revokedDeleted > 0) {
            log.info("Token cleanup: deleted {} expired refresh tokens, {} expired denylist entries",
                    refreshDeleted, revokedDeleted);
        }
    }

    static String sha256Hex(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            // SHA-256 is guaranteed to exist on every Java platform.
            throw new IllegalStateException("SHA-256 is not available", ex);
        }
    }
}
