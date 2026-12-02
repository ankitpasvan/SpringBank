package com.example.banking.repository;

import java.time.Instant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.example.banking.model.FxRate;

public interface FxRateRepository extends JpaRepository<FxRate, String> {

    Page<FxRate> findByBaseCurrencyAndTargetCurrencyAndFetchedAtAfter(
            String baseCurrency, String targetCurrency, Instant from, Pageable pageable);
}
