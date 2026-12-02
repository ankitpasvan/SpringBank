package com.example.banking.model;

import java.math.BigDecimal;
import java.time.Instant;

import org.hibernate.annotations.UuidGenerator;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

/**
 * One row per currency pair per live fetch. Only rates that came from the
 * live provider are stored - the demo fallback rates are indicative, not
 * market data, and must never appear in the history.
 */
@Entity
@Table(name = "fx_rates", indexes = @Index(name = "fx_rates_pair_fetched_idx",
        columnList = "baseCurrency, targetCurrency, fetchedAt"))
public class FxRate {

    @Id
    @UuidGenerator
    private String id;

    @Column(nullable = false, length = 3)
    private String baseCurrency;

    @Column(nullable = false, length = 3)
    private String targetCurrency;

    @Column(nullable = false, precision = 19, scale = 6)
    private BigDecimal rate;

    @Column(nullable = false, length = 100)
    private String source;

    @Column(nullable = false, updatable = false)
    private Instant fetchedAt;

    protected FxRate() {
    }

    public FxRate(String baseCurrency, String targetCurrency, BigDecimal rate, String source, Instant fetchedAt) {
        this.baseCurrency = baseCurrency;
        this.targetCurrency = targetCurrency;
        this.rate = rate;
        this.source = source;
        this.fetchedAt = fetchedAt;
    }

    public String getId() {
        return id;
    }

    public String getBaseCurrency() {
        return baseCurrency;
    }

    public String getTargetCurrency() {
        return targetCurrency;
    }

    public BigDecimal getRate() {
        return rate;
    }

    public String getSource() {
        return source;
    }

    public Instant getFetchedAt() {
        return fetchedAt;
    }
}
