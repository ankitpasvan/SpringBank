package com.example.banking.model;

import java.math.BigDecimal;
import java.time.Instant;

import org.hibernate.annotations.UuidGenerator;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * One row per pot per month that a recurring auto-deposit ran. The unique
 * (potId, runMonth) constraint is the backstop that makes a month impossible to
 * deposit twice, even if the scheduler ever runs twice.
 */
@Entity
@Table(name = "pot_auto_deposit_runs", indexes = @Index(name = "pot_auto_deposit_runs_pot_idx",
        columnList = "potId"), uniqueConstraints = @UniqueConstraint(
        name = "pot_auto_deposit_runs_unique", columnNames = {"potId", "runMonth"}))
public class PotAutoDepositRun {

    @Id
    @UuidGenerator
    private String id;

    @Column(nullable = false)
    private String potId;

    // Named runMonth (column run_month): "month" is a reserved word in H2 and
    // fails Flyway validation on the test database.
    /** Calendar month the deposit belongs to, "yyyy-MM". */
    @Column(nullable = false, length = 7)
    private String runMonth;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected PotAutoDepositRun() {
    }

    public PotAutoDepositRun(String potId, String runMonth, BigDecimal amount) {
        this.potId = potId;
        this.runMonth = runMonth;
        this.amount = amount;
        this.createdAt = Instant.now();
    }

    public String getId() {
        return id;
    }

    public String getPotId() {
        return potId;
    }

    public String getRunMonth() {
        return runMonth;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
