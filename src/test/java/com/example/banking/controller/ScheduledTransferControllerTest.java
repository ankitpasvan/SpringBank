package com.example.banking.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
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
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.dto.ScheduledTransferRunResponse;
import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.ScheduleFrequency;
import com.example.banking.model.ScheduledTransferRunStatus;
import com.example.banking.service.ScheduledTransferService;

@ExtendWith(MockitoExtension.class)
class ScheduledTransferControllerTest {

    private static final String BASE_URL = "/api/scheduled-transfers";

    @Mock
    private ScheduledTransferService scheduledTransferService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new ScheduledTransferController(scheduledTransferService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private Principal principal(String userId) {
        return () -> userId;
    }

    private ScheduledTransferResponse sampleResponse() {
        return new ScheduledTransferResponse("sched-1", "acc-1", "777777777777",
                "acc-2", "888888888888", new BigDecimal("1000.00"), "rent",
                ScheduleFrequency.MONTHLY, LocalDate.of(2026, 12, 2), true,
                Instant.now(), Instant.now());
    }

    @Test
    void create_validRequest_returns201() throws Exception {
        when(scheduledTransferService.create(eq("user-1"), any())).thenReturn(sampleResponse());

        mockMvc.perform(post(BASE_URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                {"fromAccountId":"acc-1","toAccountId":"acc-2","amount":1000.00,
                 "description":"rent","frequency":"MONTHLY","startDate":"2026-12-02"}
                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("sched-1"))
                .andExpect(jsonPath("$.fromAccountNumber").value("777777777777"))
                .andExpect(jsonPath("$.toAccountNumber").value("888888888888"))
                .andExpect(jsonPath("$.frequency").value("MONTHLY"))
                .andExpect(jsonPath("$.nextRunDate").value("2026-12-02"))
                .andExpect(jsonPath("$.active").value(true));
    }

    @Test
    void create_missingAmount_returns400() throws Exception {
        mockMvc.perform(post(BASE_URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                {"fromAccountId":"acc-1","toAccountId":"acc-2","frequency":"MONTHLY"}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.amount").exists());

        verifyNoInteractions(scheduledTransferService);
    }

    @Test
    void create_unknownFrequency_returns400() throws Exception {
        mockMvc.perform(post(BASE_URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                {"fromAccountId":"acc-1","toAccountId":"acc-2","amount":100.00,"frequency":"YEARLY"}
                """))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(scheduledTransferService);
    }

    @Test
    void create_negativeAmount_returns400() throws Exception {
        mockMvc.perform(post(BASE_URL).principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                {"fromAccountId":"acc-1","toAccountId":"acc-2","amount":-5.00,"frequency":"WEEKLY"}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.amount").exists());

        verifyNoInteractions(scheduledTransferService);
    }

    @Test
    void list_returnsSchedules() throws Exception {
        when(scheduledTransferService.list("user-1")).thenReturn(List.of(sampleResponse()));

        mockMvc.perform(get(BASE_URL).principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("sched-1"));
    }

    @Test
    void get_unknownId_returns404() throws Exception {
        when(scheduledTransferService.get("user-1", "ghost"))
                .thenThrow(new ResourceNotFoundException("Scheduled transfer not found with id: ghost"));

        mockMvc.perform(get(BASE_URL + "/ghost").principal(principal("user-1")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Scheduled transfer not found with id: ghost"));
    }

    @Test
    void setActive_pause_returns200() throws Exception {
        ScheduledTransferResponse paused = new ScheduledTransferResponse("sched-1", "acc-1",
                "777777777777", "acc-2", "888888888888", new BigDecimal("1000.00"), "rent",
                ScheduleFrequency.MONTHLY, LocalDate.of(2026, 12, 2), false,
                Instant.now(), Instant.now());
        when(scheduledTransferService.setActive(eq("user-1"), eq("sched-1"), any()))
                .thenReturn(paused);

        mockMvc.perform(put(BASE_URL + "/sched-1/active").principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                {"active":false}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    void cancel_returns204() throws Exception {
        mockMvc.perform(delete(BASE_URL + "/sched-1").principal(principal("user-1")))
                .andExpect(status().isNoContent());
    }

    @Test
    void runs_returnsRunHistory() throws Exception {
        ScheduledTransferRunResponse run = new ScheduledTransferRunResponse("run-1", "sched-1",
                LocalDate.of(2026, 12, 2), ScheduledTransferRunStatus.SUCCESS,
                new BigDecimal("1000.00"), "tx-1", null, Instant.now());
        when(scheduledTransferService.listRuns("user-1", "sched-1")).thenReturn(List.of(run));

        mockMvc.perform(get(BASE_URL + "/sched-1/runs").principal(principal("user-1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("SUCCESS"))
                .andExpect(jsonPath("$[0].transactionId").value("tx-1"));
    }
}
