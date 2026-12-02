package com.example.banking.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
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
import com.example.banking.dto.UserResponse;
import com.example.banking.exception.EmailNotConfiguredException;
import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.RateLimitExceededException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.TransactionType;
import com.example.banking.service.StatementEmailRateLimiter;
import com.example.banking.service.StatementEmailService;
import com.example.banking.service.StatementService;
import com.example.banking.service.UserService;

@ExtendWith(MockitoExtension.class)
class StatementControllerTest {

    @Mock
    private StatementService statementService;

    @Mock
    private UserService userService;

    @Mock
    private StatementEmailService statementEmailService;

    @Mock
    private StatementEmailRateLimiter statementEmailRateLimiter;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new StatementController(statementService, userService,
                                statementEmailService, statementEmailRateLimiter))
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

    // ---------- POST /statement/email ----------

    private void stubOwnerEmail() {
        when(userService.getProfile("user-1"))
                .thenReturn(new UserResponse("user-1", "Ankit Pasvan",
                        "ankitpasvan208@gmail.com", Instant.now()));
    }

    @Test
    void emailCsv_sendsToOwnerEmail() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenReturn(statement());
        when(statementService.toCsv(any())).thenReturn("Date,Type,Description,Amount,Balance after\n".getBytes());
        stubOwnerEmail();

        mockMvc.perform(post("/api/accounts/acc-1/statement/email?format=csv&from=2026-12-01&to=2026-12-31")
                        .principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ankitpasvan208@gmail.com"))
                .andExpect(jsonPath("$.format").value("csv"))
                .andExpect(jsonPath("$.transactions").value(1));

        verify(statementEmailService).sendStatement(eq("ankitpasvan208@gmail.com"), any(),
                any(), eq("statement-123456789012-2026-12-01-to-2026-12-31.csv"), eq("text/csv"));
    }

    @Test
    void emailPdf_sendsPdf() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenReturn(statement());
        when(statementService.toPdf(any())).thenReturn("%PDF-1.7 fake".getBytes());
        stubOwnerEmail();

        mockMvc.perform(post("/api/accounts/acc-1/statement/email?format=pdf").principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ankitpasvan208@gmail.com"))
                .andExpect(jsonPath("$.format").value("pdf"));

        verify(statementEmailService).sendStatement(eq("ankitpasvan208@gmail.com"), any(),
                any(), argThat(name -> name.endsWith(".pdf")), eq("application/pdf"));
    }

    @Test
    void email_unknownFormat_returns400WithoutSending() throws Exception {
        mockMvc.perform(post("/api/accounts/acc-1/statement/email?format=xlsx").principal(principal("user-1")))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(statementService, statementEmailService, statementEmailRateLimiter);
    }

    @Test
    void email_notConfigured_returns503() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenReturn(statement());
        when(statementService.toCsv(any())).thenReturn("csv".getBytes());
        stubOwnerEmail();
        doThrow(new EmailNotConfiguredException()).when(statementEmailService)
                .sendStatement(any(), any(), any(), any(), any());

        mockMvc.perform(post("/api/accounts/acc-1/statement/email?format=csv").principal(principal("user-1")))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void email_rateLimited_returns429() throws Exception {
        doThrow(new RateLimitExceededException("Too many statement emails. Please try again in 60 minutes."))
                .when(statementEmailRateLimiter).checkAllowed(eq("user-1"));

        mockMvc.perform(post("/api/accounts/acc-1/statement/email?format=csv").principal(principal("user-1")))
                .andExpect(status().isTooManyRequests());

        verifyNoInteractions(statementService, statementEmailService);
    }

    @Test
    void email_unknownAccount_returns404() throws Exception {
        when(statementService.buildStatement(eq("acc-1"), eq("user-1"), any(), any()))
                .thenThrow(new ResourceNotFoundException("Account not found with id: acc-1"));

        mockMvc.perform(post("/api/accounts/acc-1/statement/email?format=csv").principal(principal("user-1")))
                .andExpect(status().isNotFound());

        verifyNoInteractions(statementEmailService);
    }
}
