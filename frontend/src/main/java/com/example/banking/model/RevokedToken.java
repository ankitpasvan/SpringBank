package com.example.banking.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import org.hibernate.annotations.UuidGenerator;


/**
 * One entry on the access-token denylist: the JTI (token id) of an access
 * token that was logged out or invalidated by a password change, kept until
 * the token would have expired on its own. The filter rejects any token
 * whose JTI is on this list, which is what makes "logout" real - without it
 * a logged-out token would stay valid until its 1-hour expiry.
 */
@Entity
@Table(name = "revoked_tokens", indexes = {
        @Index(name = "revoked_tokens_expires_idx", columnList = "expiresAt")
})
public class RevokedToken {

    @Id
    @UuidGenerator
    private String id;

    @Column(nullable = false, unique = true)
    private String jti;

    @Column(nullable = false)
    private Instant expiresAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    /** Required by JPA. */
    protected RevokedToken() {
    }

    public RevokedToken(String jti, Instant expiresAt) {
        this.jti = jti;
        this.expiresAt = expiresAt;
        this.createdAt = Instant.now();
    }

    public String getId() {
        return id;
    }

    public String getJti() {
        return jti;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
