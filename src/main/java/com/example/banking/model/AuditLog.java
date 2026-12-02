package com.example.banking.model;

import java.math.BigDecimal;
import java.time.Instant;

import org.hibernate.annotations.UuidGenerator;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/**
 * One audit entry per money move, per account affected. It is a faithful
 * mirror of the ledger: a deposit writes one entry, a withdrawal one entry,
 * and a transfer writes two (TRANSFER_OUT on the sender, TRANSFER_IN on the
 * receiver). The entry is written inside the same transaction as the money
 * move, so an audit row can never exist without its ledger rows and a rolled
 * back move leaves no audit trace either.
 */
@Entity
@Table(name = "audit_logs", indexes = @Index(name = "audit_logs_account_created_idx",
        columnList = "accountId, createdAt"))
public class AuditLog {

    @Id
    @UuidGenerator
    private String id;

    @Column(nullable = false)
    private String userId;

    @Column(nullable = false)
    private String accountId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TransactionType type;

    @Column(nullable = false)
    private BigDecimal amount;

    @Column(nullable = false)
    private BigDecimal balanceAfter;

    private String description;

    /**
     * The other side of a transfer: the receiver for a TRANSFER_OUT entry,
     * the sender for a TRANSFER_IN entry. Null for deposits and withdrawals.
     */
    private String toAccountId;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected AuditLog() {
    }

    public AuditLog(String userId, String accountId, TransactionType type, BigDecimal amount,
                    BigDecimal balanceAfter, String description, String toAccountId) {
        this.userId = userId;
        this.accountId = accountId;
        this.type = type;
        this.amount = amount;
        this.balanceAfter = balanceAfter;
        this.description = description;
        this.toAccountId = toAccountId;
        this.createdAt = Instant.now();
    }

    public String getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public String getAccountId() {
        return accountId;
    }

    public TransactionType getType() {
        return type;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public BigDecimal getBalanceAfter() {
        return balanceAfter;
    }

    public String getDescription() {
        return description;
    }

    public String getToAccountId() {
        return toAccountId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
