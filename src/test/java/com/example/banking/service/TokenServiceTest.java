package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;

import com.example.banking.exception.InvalidTokenException;
import com.example.banking.model.RefreshToken;
import com.example.banking.repository.RefreshTokenRepository;
import com.example.banking.repository.RevokedTokenRepository;


@DataJpaTest
@Import(TokenService.class)
class TokenServiceTest {

    @Autowired
    private TokenService tokenService;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private RevokedTokenRepository revokedTokenRepository;

    // The denylist fast-path reads Redis; in these tests Redis is a mock that
    // answers "miss" unless a test stubs a hit.
    @MockitoBean
    private RedisClient redisClient;

    @Test
    void createRefreshToken_storesOnlyTheHash() {
        String rawToken = tokenService.createRefreshToken("user-1");

        assertNotNull(rawToken);
        List<RefreshToken> stored = refreshTokenRepository.findAll();
        assertEquals(1, stored.size());
        assertEquals("user-1", stored.get(0).getUserId());
        assertNotEquals(rawToken, stored.get(0).getTokenHash());
        assertEquals(TokenService.sha256Hex(rawToken), stored.get(0).getTokenHash());
        assertFalse(stored.get(0).isRevoked());
        assertTrue(stored.get(0).getExpiresAt().isAfter(Instant.now().plusSeconds(6 * 24 * 3600)),
                "a refresh token should live about 7 days");
    }

    @Test
    void rotateRefreshToken_validToken_revokesOldAndIssuesNew() {
        String oldToken = tokenService.createRefreshToken("user-1");

        TokenService.RotationResult rotation = tokenService.rotateRefreshToken(oldToken);

        assertEquals("user-1", rotation.userId());
        assertNotEquals(oldToken, rotation.newRefreshToken());
        assertTrue(refreshTokenRepository.findByTokenHash(TokenService.sha256Hex(oldToken))
                .orElseThrow().isRevoked());

        // The new token works, so rotation can continue.
        assertDoesNotThrowRotation(rotation.newRefreshToken());
    }

    private void assertDoesNotThrowRotation(String token) {
        TokenService.RotationResult next = tokenService.rotateRefreshToken(token);
        assertNotNull(next.newRefreshToken());
    }

    @Test
    void rotateRefreshToken_reusedOldToken_throwsInvalidToken() {
        String oldToken = tokenService.createRefreshToken("user-1");
        tokenService.rotateRefreshToken(oldToken);

        assertThrows(InvalidTokenException.class, () -> tokenService.rotateRefreshToken(oldToken));
    }

    @Test
    void rotateRefreshToken_unknownToken_throwsInvalidToken() {
        assertThrows(InvalidTokenException.class, () -> tokenService.rotateRefreshToken("nonsense-token"));
    }

    @Test
    void rotateRefreshToken_expiredToken_throwsInvalidToken() {
        RefreshToken expired = new RefreshToken("user-1", TokenService.sha256Hex("expired-raw"),
                Instant.now().minusSeconds(60));
        refreshTokenRepository.save(expired);

        assertThrows(InvalidTokenException.class, () -> tokenService.rotateRefreshToken("expired-raw"));
    }

    @Test
    void revokeRefreshToken_thenRotate_throwsInvalidToken() {
        String rawToken = tokenService.createRefreshToken("user-1");
        tokenService.revokeRefreshToken(rawToken);

        assertThrows(InvalidTokenException.class, () -> tokenService.rotateRefreshToken(rawToken));
    }

    @Test
    void revokeRefreshToken_unknownToken_isIgnored() {
        // Logout must not leak whether a token existed.
        tokenService.revokeRefreshToken("nonsense-token");
        assertEquals(0, refreshTokenRepository.count());
    }

    @Test
    void revokeAllRefreshTokens_revokesOnlyThatUsersTokens() {
        tokenService.createRefreshToken("user-1");
        tokenService.createRefreshToken("user-1");
        tokenService.createRefreshToken("user-2");

        tokenService.revokeAllRefreshTokens("user-1");

        assertEquals(0, refreshTokenRepository.findByUserIdAndRevokedFalse("user-1").size());
        assertEquals(1, refreshTokenRepository.findByUserIdAndRevokedFalse("user-2").size());
    }

    @Test
    void revokeAccessToken_andIsRevoked() {
        tokenService.revokeAccessToken("jti-1", Instant.now().plusSeconds(3600));

        assertTrue(tokenService.isAccessTokenRevoked("jti-1"));
        assertFalse(tokenService.isAccessTokenRevoked("jti-2"));
        assertFalse(tokenService.isAccessTokenRevoked(null));
    }

    @Test
    void revokeAccessToken_isIdempotent() {
        tokenService.revokeAccessToken("jti-1", Instant.now().plusSeconds(3600));
        tokenService.revokeAccessToken("jti-1", Instant.now().plusSeconds(3600));

        assertEquals(1, revokedTokenRepository.count());
    }

    @Test
    void cleanupExpiredTokens_deletesOnlyExpiredRows() {
        RefreshToken expiredRefresh = new RefreshToken("user-1", TokenService.sha256Hex("old"),
                Instant.now().minusSeconds(60));
        refreshTokenRepository.save(expiredRefresh);
        tokenService.createRefreshToken("user-1");
        tokenService.revokeAccessToken("expired-jti", Instant.now().minusSeconds(60));
        tokenService.revokeAccessToken("live-jti", Instant.now().plusSeconds(3600));

        tokenService.cleanupExpiredTokens();

        assertEquals(1, refreshTokenRepository.count());
        assertEquals(1, revokedTokenRepository.count());
        assertTrue(tokenService.isAccessTokenRevoked("live-jti"));
    }

    // ---------- Redis denylist fast-path (Phase 2) ----------

    @Test
    void revokeAccessToken_writesToRedisAndDatabase() {
        tokenService.revokeAccessToken("jti-1", Instant.now().plusSeconds(3600));

        verify(redisClient).set(eq("revoked:jti:jti-1"), eq("1"), any(Duration.class));
        assertTrue(tokenService.isAccessTokenRevoked("jti-1"));
    }

    @Test
    void isAccessTokenRevoked_redisHit_returnsTrueWithoutDatabase() {
        when(redisClient.get("revoked:jti:jti-9")).thenReturn(Optional.of("1"));

        assertTrue(tokenService.isAccessTokenRevoked("jti-9"));
    }
}
