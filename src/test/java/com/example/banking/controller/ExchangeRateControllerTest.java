package com.example.banking.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.banking.dto.FxRateResponse;
import com.example.banking.service.ExchangeRateService;

@ExtendWith(MockitoExtension.class)
class ExchangeRateControllerTest {

    @Mock
    private ExchangeRateService exchangeRateService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new ExchangeRateController(exchangeRateService)).build();
    }

    @Test
    void history_returnsStoredRates() throws Exception {
        when(exchangeRateService.getHistory("INR", "USD", 30)).thenReturn(List.of(
                new FxRateResponse("INR", "USD", new BigDecimal("0.010763"), "Frankfurter / ECB", Instant.now())));

        mockMvc.perform(get("/api/rates/history?base=INR&target=USD&days=30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].base").value("INR"))
                .andExpect(jsonPath("$[0].target").value("USD"))
                .andExpect(jsonPath("$[0].source").value("Frankfurter / ECB"));
    }

    @Test
    void history_defaultsToInrUsd30Days() throws Exception {
        when(exchangeRateService.getHistory("INR", "USD", 30)).thenReturn(List.of());

        mockMvc.perform(get("/api/rates/history"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
