package com.example.banking.controller;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import com.example.banking.dto.BeneficiaryRequest;
import com.example.banking.dto.BeneficiaryResponse;
import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.service.BeneficiaryService;


@ExtendWith(MockitoExtension.class)
class BeneficiaryControllerTest {

    private static final String URL = "/api/beneficiaries";

    @Mock
    private BeneficiaryService beneficiaryService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new BeneficiaryController(beneficiaryService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private Principal principal(String userId) {
        return () -> userId;
    }

    private BeneficiaryResponse sample(String id, boolean verified) {
        return new BeneficiaryResponse(id, "Emergency", "Ankit Pasvan", "INR", "India",
                "123456789012", "SBIN0123456", "State Bank", null, verified, null, Instant.now());
    }

    private String validRequestJson() {
        return """
                {"nickname":"Emergency","legalName":"Ankit Pasvan","currency":"INR","country":"India",
                 "accountNumber":"123456789012","ifsc":"SBIN0123456","bankName":"State Bank"}
                """;
    }

    @Test
    void list_returnsCallerBeneficiaries() throws Exception {
        when(beneficiaryService.list("user-1")).thenReturn(List.of(sample("b-1", false), sample("b-2", true)));

        mockMvc.perform(get(URL).principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].id").value("b-1"))
                .andExpect(jsonPath("$[0].verified").value(false))
                .andExpect(jsonPath("$[1].verified").value(true));
    }

    @Test
    void create_validRequest_returns201() throws Exception {
        when(beneficiaryService.create(any(), any(BeneficiaryRequest.class))).thenReturn(sample("b-1", false));

        mockMvc.perform(post(URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content(validRequestJson()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("b-1"))
                .andExpect(jsonPath("$.nickname").value("Emergency"))
                .andExpect(jsonPath("$.verified").value(false));
    }

    @Test
    void create_unsupportedCurrency_returns400() throws Exception {
        mockMvc.perform(post(URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"nickname":"Emergency","legalName":"Ankit Pasvan","currency":"BTC",
                                 "country":"India","accountNumber":"123456789012"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.currency").exists());
    }

    @Test
    void create_missingNickname_returns400() throws Exception {
        mockMvc.perform(post(URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"legalName":"Ankit Pasvan","currency":"INR",
                                 "country":"India","accountNumber":"123456789012"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.nickname").exists());
    }

    @Test
    void verify_returnsVerifiedBeneficiary() throws Exception {
        when(beneficiaryService.verify("user-1", "b-1")).thenReturn(sample("b-1", true));

        mockMvc.perform(post(URL + "/b-1/verify").principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verified").value(true));
    }

    @Test
    void delete_returns204() throws Exception {
        mockMvc.perform(delete(URL + "/b-1").principal(principal("user-1")))
                .andExpect(status().isNoContent());
    }

    @Test
    void delete_unknownId_returns404() throws Exception {
        doThrow(new ResourceNotFoundException("Beneficiary not found with id: missing"))
                .when(beneficiaryService).delete("user-1", "missing");

        mockMvc.perform(delete(URL + "/missing").principal(principal("user-1")))
                .andExpect(status().isNotFound());
    }
}
