package com.example.banking.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.banking.dto.PotRequest;
import com.example.banking.dto.PotResponse;
import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.service.SavingsPotService;


@ExtendWith(MockitoExtension.class)
class SavingsPotControllerTest {

    private static final String URL = "/api/pots";

    @Mock
    private SavingsPotService potService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new SavingsPotController(potService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private Principal principal(String userId) {
        return () -> userId;
    }

    private PotResponse sample(String id, String balance) {
        Instant now = Instant.now();
        return new PotResponse(id, "Holiday", "INR", new BigDecimal("50000.00"),
                new BigDecimal(balance), "plane", null, null, now, now);
    }

    @Test
    void list_returnsCallerPots() throws Exception {
        when(potService.list("user-1")).thenReturn(List.of(sample("p-1", "1000.00"), sample("p-2", "0.00")));

        mockMvc.perform(get(URL).principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value("p-1"))
                .andExpect(jsonPath("$[0].balance").value(1000.00))
                .andExpect(jsonPath("$[1].balance").value(0.00));
    }

    @Test
    void create_validRequest_returns201() throws Exception {
        when(potService.create(any(), any(PotRequest.class))).thenReturn(sample("p-1", "0.00"));

        mockMvc.perform(post(URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"name":"Holiday","currency":"INR","targetAmount":50000.00,"icon":"plane"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("p-1"))
                .andExpect(jsonPath("$.name").value("Holiday"))
                .andExpect(jsonPath("$.targetAmount").value(50000.00));
    }

    @Test
    void create_negativeTarget_returns400() throws Exception {
        mockMvc.perform(post(URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"name":"Holiday","currency":"INR","targetAmount":-100.00}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.targetAmount").exists());
    }

    @Test
    void addMoney_validRequest_returnsUpdatedPot() throws Exception {
        when(potService.addMoney(eq("user-1"), eq("p-1"), eq("acc-1"), eq(new BigDecimal("500.00"))))
                .thenReturn(sample("p-1", "500.00"));

        mockMvc.perform(post(URL + "/p-1/add").principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"accountId":"acc-1","amount":500.00}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.balance").value(500.00));
    }

    @Test
    void addMoney_missingAmount_returns400() throws Exception {
        mockMvc.perform(post(URL + "/p-1/add").principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"accountId":"acc-1"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.amount").exists());
    }

    @Test
    void withdrawMoney_validRequest_returnsUpdatedPot() throws Exception {
        when(potService.withdrawMoney(eq("user-1"), eq("p-1"), eq("acc-1"), eq(new BigDecimal("200.00"))))
                .thenReturn(sample("p-1", "300.00"));

        mockMvc.perform(post(URL + "/p-1/withdraw").principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"accountId":"acc-1","amount":200.00}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.balance").value(300.00));
    }

    @Test
    void delete_returns204() throws Exception {
        mockMvc.perform(delete(URL + "/p-1").principal(principal("user-1")))
                .andExpect(status().isNoContent());
    }

    @Test
    void setAutoDeposit_validRequest_returnsUpdatedPot() throws Exception {
        PotResponse enrolled = new PotResponse("p-1", "Holiday", "INR", new BigDecimal("50000.00"),
                new BigDecimal("0.00"), "plane", new BigDecimal("1000.00"), "acc-1",
                Instant.now(), Instant.now());
        when(potService.setAutoDeposit(eq("user-1"), eq("p-1"), eq("acc-1"), eq(new BigDecimal("1000.00"))))
                .thenReturn(enrolled);

        mockMvc.perform(put(URL + "/p-1/auto-deposit").principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"accountId":"acc-1","amount":1000.00}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.autoDepositAmount").value(1000.00))
                .andExpect(jsonPath("$.autoDepositAccountId").value("acc-1"));
    }

    @Test
    void setAutoDeposit_zeroAmount_returns400() throws Exception {
        mockMvc.perform(put(URL + "/p-1/auto-deposit").principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"accountId":"acc-1","amount":0}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.amount").exists());
    }

    @Test
    void disableAutoDeposit_returns204() throws Exception {
        mockMvc.perform(delete(URL + "/p-1/auto-deposit").principal(principal("user-1")))
                .andExpect(status().isNoContent());
    }
}
