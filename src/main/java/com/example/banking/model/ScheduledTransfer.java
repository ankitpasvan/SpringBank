package com.example.banking.model;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import org.hibernate.annotations.UuidGenerator;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/**
 * A standing instruction: move {@code amount} from one account to another on
 * a repeating schedule. The scheduler runs once a day and executes every
 * active schedule whose {@code nextRunDate} has arrived; after each run (hit
 * or miss) the date advances by the frequency, so a schedule never
 * bulk-catches-up on missed runs.
 *
 * Like every other entity here, accounts are referenced by plain String id
 * (no @ManyToOne), so there are no foreign-key constraints to fight.
 */
@Entity
@Table(name = "scheduled_transfers", indexes = {
        @Index(name = "scheduled_transfers_user_idx", columnList = "userId"),
        @Index(name = "scheduled_transfers_due_idx", columnList = "active, nextRunDate")
})
public class ScheduledTransfer {

    @Id
    @UuidGenerator
    private String id;

    @Column(nullable = false)
    private String userId;

    @Column(nullable = false)
    private String fromAccountId;

    @Column(nullable = false)
    private String toAccountId;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(length = 100)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ScheduleFrequency frequency;

    /** The next date the scheduler must execute this instruction. */
    @Column(nullable = false)
    private LocalDate nextRunDate;

    /** False = paused by the user; the scheduler skips paused schedules. */
    @Column(nullable = false)
    private boolean active;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    private Instant updatedAt;

    protected ScheduledTransfer() {
    }

    public ScheduledTransfer(String userId, String fromAccountId, String toAccountId, BigDecimal amount,
                             String description, ScheduleFrequency frequency, LocalDate nextRunDate) {
        this.userId = userId;
        this.fromAccountId = fromAccountId;
        this.toAccountId = toAccountId;
        this.amount = amount;
        this.description = description;
        this.frequency = frequency;
        this.nextRunDate = nextRunDate;
        this.active = true;
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getFromAccountId() { return fromAccountId; }
    public String getToAccountId() { return toAccountId; }
    public BigDecimal getAmount() { return amount; }
    public String getDescription() { return description; }
    public ScheduleFrequency getFrequency() { return frequency; }
    public LocalDate getNextRunDate() { return nextRunDate; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setNextRunDate(LocalDate nextRunDate) { this.nextRunDate = nextRunDate; }
    public void setActive(boolean active) { this.active = active; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
