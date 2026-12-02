package com.example.banking.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.banking.dto.TransactionResponse;
import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.model.TransactionType;
import com.example.banking.service.StatementService;

@ExtendWith(MockitoExtension.class)
class StatementControllerTest {

    @Mock
    private StatementService statementService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new StatementController(statementService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private Principal principal(String userId) {
        return () -> userId;
    }

    private StatementService.Statement statement() {
        TransactionResponse row = new TransactionResponse("tx-1", "acc-1", TransactionType.DEPOSIT,
                new BigDecimal("1000.00"), new BigDecimal("1000.00"), "salary", Instant.now());
        return new StatementService.Statement("123456789012", "SAVINGS",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31),
                BigDecimal.ZERO, new BigDecimal("1000.00"), List.of(row));
    }

    @Test
    void downloadCsv_returnsAttachment() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenReturn(statement());
        when(statementService.toCsv(any())).thenReturn("Date,Type,Description,Amount,Balance after\n".getBytes());

        mockMvc.perform(get("/api/accounts/acc-1/statement?format=csv&from=2026-12-01&to=2026-12-31").principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/csv"))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.containsString("attachment")))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.containsString("statement-123456789012-2026-12-01-to-2026-12-31.csv")));
    }

    @Test
    void downloadPdf_returnsPdf() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenReturn(statement());
        when(statementService.toPdf(any())).thenReturn("%PDF-1.7 fake".getBytes());

        mockMvc.perform(get("/api/accounts/acc-1/statement?format=pdf").principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/pdf"));
    }

    @Test
    void download_unknownFormat_returns400() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenReturn(statement());

        mockMvc.perform(get("/api/accounts/acc-1/statement?format=xlsx").principal(principal("user-1")))
                .andExpect(status().isBadRequest());
    }
}
