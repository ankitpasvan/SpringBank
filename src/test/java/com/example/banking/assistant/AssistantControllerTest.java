package com.example.banking.assistant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.exception.RateLimitExceededException;

@ExtendWith(MockitoExtension.class)
class AssistantControllerTest {

    @Mock
    private AssistantService assistantService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new AssistantController(assistantService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private Principal principal(String userId) {
        return () -> userId;
    }

    @Test
    void chat_returnsReply() throws Exception {
        when(assistantService.chat(eq("user-1"), eq("What's my balance?")))
                .thenReturn(new AssistantResponse("Your total balance is ₹48,250.00.",
                        List.of("balances"), null, false, null));

        mockMvc.perform(post("/api/assistant/chat")
                        .principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\": \"What's my balance?\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply").value("Your total balance is ₹48,250.00."))
                .andExpect(jsonPath("$.toolsUsed[0]").value("balances"))
                .andExpect(jsonPath("$.aiPowered").value(false));

        verify(assistantService).chat("user-1", "What's my balance?");
    }

    @Test
    void chat_withDraft_returnsDraft() throws Exception {
        TransferDraft draft = new TransferDraft("acc-2", "•••• 8888", "Current •••• 8888",
                new BigDecimal("500"), "Transfer via assistant");
        when(assistantService.chat(eq("user-1"), any()))
                .thenReturn(new AssistantResponse("I have prepared a transfer.",
                        List.of("transfer_draft"), draft, false, null));

        mockMvc.perform(post("/api/assistant/chat")
                        .principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\": \"Send 500 to my Current account\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.draft.toAccountId").value("acc-2"))
                .andExpect(jsonPath("$.draft.amount").value(500));
    }

    @Test
    void chat_rateLimited_returns429() throws Exception {
        when(assistantService.chat(eq("user-1"), any()))
                .thenThrow(new RateLimitExceededException("Too many assistant messages."));

        mockMvc.perform(post("/api/assistant/chat")
                        .principal(principal("user-1"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\": \"Hi\"}"))
                .andExpect(status().isTooManyRequests());
    }
}
