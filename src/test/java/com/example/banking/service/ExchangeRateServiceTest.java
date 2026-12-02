package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;

import com.example.banking.dto.ExchangeRateResponse;
import com.example.banking.model.FxRate;
import com.example.banking.repository.FxRateRepository;


@ExtendWith(MockitoExtension.class)
class ExchangeRateServiceTest {

    @Mock
    private RedisClient redisClient;

    @Mock
    private FxRateRepository fxRateRepository;

    private ExchangeRateService newService() {
        return new ExchangeRateService(redisClient, fxRateRepository);
    }

    @Test
    void sameCurrencyRateIsOne() {
        ExchangeRateService service = newService();
        assertEquals(0, service.getRate("INR", "INR").compareTo(BigDecimal.ONE));
        assertEquals(0, service.getRate("USD", "USD").compareTo(BigDecimal.ONE));
    }

    @Test
    void feeIsZeroPointFourNinePercent() {
        ExchangeRateService service = newService();
        assertEquals(0, service.feeFor(new BigDecimal("10000")).compareTo(new BigDecimal("49.00")));
        assertEquals(0, service.feeFor(BigDecimal.ZERO).compareTo(BigDecimal.ZERO));
    }

    @Test
    void supportedCurrenciesContainInrAndUsd() {
        ExchangeRateService service = newService();
        assertTrue(service.supportedCurrencies().contains("INR"));
        assertTrue(service.supportedCurrencies().contains("USD"));
        assertTrue(service.supportedCurrencies().contains("EUR"));
    }

    @Test
    void inrToUsdRateIsPositive() {
        ExchangeRateService service = newService();
        BigDecimal rate = service.getRate("INR", "USD");
        assertTrue(rate.compareTo(BigDecimal.ZERO) > 0);
        assertTrue(rate.compareTo(new BigDecimal("0.02")) < 0);

        // The fetched rates are written to the Redis cache for the next caller.
        verify(redisClient).set(eq("fx:rates:INR:USD"), anyString(), eq(Duration.ofMinutes(10)));
    }

    @Test
    void getRates_redisHit_returnsCachedRatesWithoutNetwork() {
        String cachedJson = """
                {"rates":{"USD":"0.010763"},"fetchedAt":"%s","fallback":false,"source":"Frankfurter / ECB"}
                """.formatted(Instant.now().toString());
        when(redisClient.get("fx:rates:INR:USD")).thenReturn(Optional.of(cachedJson));

        ExchangeRateResponse response = newService().getRates("INR", List.of("USD"));

        assertEquals(0, response.rates().get("USD").compareTo(new BigDecimal("0.010763")));
        assertFalse(response.fallback());
    }

    @Test
    void getRates_liveRatesArePersisted_fallbackRatesAreNot() {
        ExchangeRateResponse response = newService().getRates("INR", List.of("USD"));

        if (response.fallback()) {
            // Demo fallback rates are indicative, not market data: never stored.
            verifyNoInteractions(fxRateRepository);
        } else {
            ArgumentCaptor<FxRate> captor = ArgumentCaptor.forClass(FxRate.class);
            verify(fxRateRepository).save(captor.capture());
            assertEquals("INR", captor.getValue().getBaseCurrency());
            assertEquals("USD", captor.getValue().getTargetCurrency());
            assertEquals(0, captor.getValue().getRate().compareTo(response.rates().get("USD")));
            assertEquals("Frankfurter / ECB", captor.getValue().getSource());
        }
    }

    @Test
    void getHistory_returnsStoredRatesNewestFirst() {
        FxRate row = new FxRate("INR", "USD", new BigDecimal("0.010763"), "Frankfurter / ECB", Instant.now());
        when(fxRateRepository.findByBaseCurrencyAndTargetCurrencyAndFetchedAtAfter(
                eq("INR"), eq("USD"), any(), any()))
                .thenReturn(new PageImpl<>(List.of(row)));

        List<com.example.banking.dto.FxRateResponse> history = newService().getHistory("INR", "USD", 30);

        assertEquals(1, history.size());
        assertEquals("USD", history.get(0).target());
        assertEquals(0, history.get(0).rate().compareTo(new BigDecimal("0.010763")));
    }

    @Test
    void getHistory_daysOutOfRange_throws() {
        assertThrows(IllegalArgumentException.class, () -> newService().getHistory("INR", "USD", 0));
        assertThrows(IllegalArgumentException.class, () -> newService().getHistory("INR", "USD", 91));
    }
}
