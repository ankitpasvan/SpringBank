package com.example.banking.dto;

import java.math.BigDecimal;
import java.time.Instant;

import com.example.banking.model.FxRate;

public record FxRateResponse(
        String base,
        String target,
        BigDecimal rate,
        String source,
        Instant fetchedAt
) {

    public static FxRateResponse from(FxRate fxRate) {
        return new FxRateResponse(
                fxRate.getBaseCurrency(), fxRate.getTargetCurrency(), fxRate.getRate(),
                fxRate.getSource(), fxRate.getFetchedAt());
    }
}
