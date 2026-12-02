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
import jakarta.persistence.UniqueConstraint;

/**
 * One row per schedule per date that the scheduler attempted. The unique
 * (scheduleId, runDate) constraint is the backstop that makes a date
 * impossible to execute twice, even if the scheduler ever runs twice.
 * A FAILED row is not an error to hide: it is the record the user sees when
 * a run bounced (usually insufficient funds), and the schedule still advances
 * so the next run is not blocked by one bad month.
 */
@Entity
@Table(name = "scheduled_transfer_runs", indexes = @Index(name = "scheduled_transfer_runs_schedule_idx",
        columnList = "scheduleId"), uniqueConstraints = @UniqueConstraint(
        name = "scheduled_transfer_runs_unique", columnNames = {"scheduleId", "runDate"}))
public class ScheduledTransferRun {

    @Id
    @UuidGenerator
    private String id;

    @Column(nullable = false)
    private String scheduleId;

    /** The date this run belongs to (the schedule's nextRunDate at run time). */
    @Column(nullable = false)
    private LocalDate runDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ScheduledTransferRunStatus status;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    /** The ledger transaction the run produced. Null when the run failed. */
    private String transactionId;

    /** Why a run failed (e.g. "Insufficient funds"). Null on success. */
    @Column(length = 255)
    private String failureReason;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    protected ScheduledTransferRun() {
    }

    public ScheduledTransferRun(String scheduleId, LocalDate runDate, ScheduledTransferRunStatus status,
                                BigDecimal amount, String transactionId, String failureReason) {
        this.scheduleId = scheduleId;
        this.runDate = runDate;
        this.status = status;
        this.amount = amount;
        this.transactionId = transactionId;
        this.failureReason = failureReason;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getScheduleId() { return scheduleId; }
    public LocalDate getRunDate() { return runDate; }
    public ScheduledTransferRunStatus getStatus() { return status; }
    public BigDecimal getAmount() { return amount; }
    public String getTransactionId() { return transactionId; }
    public String getFailureReason() { return failureReason; }
    public Instant getCreatedAt() { return createdAt; }
}
