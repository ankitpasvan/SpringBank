package com.example.banking.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.banking.assistant.LocalAssistantPlanner.Plan;
import com.example.banking.dto.AccountResponse;
import com.example.banking.dto.BeneficiaryResponse;
import com.example.banking.exception.RateLimitExceededException;
import com.example.banking.model.AccountType;

@ExtendWith(MockitoExtension.class)
class AssistantServiceTest {

    @Mock
    private AssistantRateLimiter rateLimiter;
    @Mock
    private LocalAssistantPlanner planner;
    @Mock
    private AssistantToolService tools;
    @Mock
    private LlmClient llm;

    private AssistantService service;

    private AccountResponse savings() {
        return new AccountResponse("acc-1", "777777777777", "user-1", AccountType.SAVINGS,
                new BigDecimal("32100.00"), Instant.now(), Instant.now());
    }

    private AccountResponse current() {
        return new AccountResponse("acc-2", "888888888888", "user-1", AccountType.CURRENT,
                new BigDecimal("16150.00"), Instant.now(), Instant.now());
    }

    @BeforeEach
    void setUp() {
        service = new AssistantService(rateLimiter, planner, tools, llm);
        lenient().when(llm.isConfigured()).thenReturn(false);
    }

    @Test
    void localBalances_answersFromRealData() {
        when(planner.plan(anyString())).thenReturn(Plan.of(LocalAssistantPlanner.TOOL_BALANCES));
        when(tools.balances("user-1")).thenReturn(List.of(savings(), current()));

        AssistantResponse response = service.chat("user-1", "What's my balance?");

        assertTrue(response.reply().contains("32,100.00"));
        assertTrue(response.reply().contains("Savings"));
        assertFalse(response.aiPowered());
        assertEquals(List.of(LocalAssistantPlanner.TOOL_BALANCES), response.toolsUsed());
        assertNull(response.draft());
        verify(rateLimiter).checkAllowed("user-1");
    }

    @Test
    void aiCompose_replacesTemplateReply() {
        when(llm.isConfigured()).thenReturn(true);
        when(planner.plan(anyString())).thenReturn(Plan.of(LocalAssistantPlanner.TOOL_BALANCES));
        when(tools.balances("user-1")).thenReturn(List.of(savings()));
        when(llm.compose(anyString(), anyString())).thenReturn("AI phrasing of your balance.");

        AssistantResponse response = service.chat("user-1", "What's my balance?");

        assertEquals("AI phrasing of your balance.", response.reply());
        assertTrue(response.aiPowered());
    }

    @Test
    void aiComposeFailure_fallsBackToTemplateWithNotice() {
        when(llm.isConfigured()).thenReturn(true);
        when(planner.plan(anyString())).thenReturn(Plan.of(LocalAssistantPlanner.TOOL_BALANCES));
        when(tools.balances("user-1")).thenReturn(List.of(savings()));
        when(llm.compose(anyString(), anyString())).thenThrow(new RuntimeException("Google is down"));

        AssistantResponse response = service.chat("user-1", "What's my balance?");

        assertTrue(response.reply().contains("32,100.00"));
        assertFalse(response.aiPowered());
        assertNotNull(response.notice());
    }

    @Test
    void aiClassify_usedWhenLocalPlannerFindsNothing() {
        when(llm.isConfigured()).thenReturn(true);
        when(planner.plan(anyString())).thenReturn(Plan.of(LocalAssistantPlanner.TOOL_NONE));
        when(llm.classify(anyString()))
                .thenReturn(new LlmClient.ClassifyResult(LocalAssistantPlanner.TOOL_BALANCES, null, null));
        when(tools.balances("user-1")).thenReturn(List.of(savings()));
        lenient().when(llm.compose(anyString(), anyString())).thenReturn("AI balance.");

        AssistantResponse response = service.chat("user-1", "balance?");

        assertEquals("AI balance.", response.reply());
        verify(tools).balances("user-1");
    }

    @Test
    void aiClassifyFailure_answersWithCapabilities() {
        when(llm.isConfigured()).thenReturn(true);
        when(planner.plan(anyString())).thenReturn(Plan.of(LocalAssistantPlanner.TOOL_NONE));
        when(llm.classify(anyString())).thenThrow(new RuntimeException("Google is down"));

        AssistantResponse response = service.chat("user-1", "something odd");

        assertTrue(response.reply().contains("I can check your balances"));
        assertFalse(response.aiPowered());
    }

    @Test
    void transferDraft_toOwnAccount_preparesDraft() {
        when(planner.plan(anyString()))
                .thenReturn(new Plan(LocalAssistantPlanner.TOOL_TRANSFER_DRAFT,
                        new BigDecimal("500"), "current"));
        when(tools.findOwnAccount(eq("user-1"), eq("current"))).thenReturn(java.util.Optional.of(current()));

        AssistantResponse response = service.chat("user-1", "Send ₹500 to my Current account");

        assertNotNull(response.draft());
        assertEquals("acc-2", response.draft().toAccountId());
        assertEquals(new BigDecimal("500"), response.draft().amount());
        assertTrue(response.reply().contains("prepared"));
    }

    @Test
    void transferDraft_toPerson_explainsExternalTransfers() {
        when(planner.plan(anyString()))
                .thenReturn(new Plan(LocalAssistantPlanner.TOOL_TRANSFER_DRAFT,
                        new BigDecimal("500"), "rahul"));
        when(tools.findOwnAccount(eq("user-1"), eq("rahul"))).thenReturn(java.util.Optional.empty());
        BeneficiaryResponse rahul = new BeneficiaryResponse("ben-1", "Rahul", "Rahul Kumar", "INR",
                "India", "123456789012", null, "State Bank", null, true, Instant.now(), Instant.now());
        when(tools.findBeneficiary(eq("user-1"), eq("rahul"))).thenReturn(java.util.Optional.of(rahul));

        AssistantResponse response = service.chat("user-1", "Send ₹500 to Rahul");

        assertNull(response.draft());
        assertTrue(response.reply().contains("cannot send money"));
    }

    @Test
    void rateLimited_throwsBeforePlanning() {
        doThrow(new RateLimitExceededException("Too many assistant messages."))
                .when(rateLimiter).checkAllowed(eq("user-1"));

        assertThrows(RateLimitExceededException.class,
                () -> service.chat("user-1", "What's my balance?"));
    }
}
