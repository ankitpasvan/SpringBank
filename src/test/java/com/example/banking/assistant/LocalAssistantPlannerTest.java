package com.example.banking.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class LocalAssistantPlannerTest {

    private final LocalAssistantPlanner planner = new LocalAssistantPlanner();

    @Test
    void balances() {
        assertEquals(LocalAssistantPlanner.TOOL_BALANCES, planner.plan("What's my balance?").tool());
        assertEquals(LocalAssistantPlanner.TOOL_BALANCES, planner.plan("Mera balance kitna hai?").tool());
    }

    @Test
    void spending() {
        assertEquals(LocalAssistantPlanner.TOOL_SPENDING,
                planner.plan("How much did I spend this month?").tool());
        assertEquals(LocalAssistantPlanner.TOOL_SPENDING,
                planner.plan("Is mahine kitna kharcha hua?").tool());
    }

    @Test
    void recent() {
        assertEquals(LocalAssistantPlanner.TOOL_RECENT,
                planner.plan("Show my recent transactions").tool());
    }

    @Test
    void pots() {
        assertEquals(LocalAssistantPlanner.TOOL_POTS, planner.plan("My savings pots").tool());
        assertEquals(LocalAssistantPlanner.TOOL_POTS,
                planner.plan("How much is in my Holiday pot?").tool());
    }

    @Test
    void schedules() {
        assertEquals(LocalAssistantPlanner.TOOL_SCHEDULES,
                planner.plan("My scheduled transfers").tool());
    }

    @Test
    void beneficiaries() {
        assertEquals(LocalAssistantPlanner.TOOL_BENEFICIARIES,
                planner.plan("List my beneficiaries").tool());
    }

    @Test
    void transferDraft_toOwnAccount() {
        LocalAssistantPlanner.Plan plan = planner.plan("Send ₹500 to my Current account");
        assertEquals(LocalAssistantPlanner.TOOL_TRANSFER_DRAFT, plan.tool());
        assertEquals(new BigDecimal("500"), plan.amount());
        assertEquals("current", plan.target());
    }

    @Test
    void transferDraft_toPerson_hinglish() {
        LocalAssistantPlanner.Plan plan = planner.plan("Rahul ko 1000 bhej");
        assertEquals(LocalAssistantPlanner.TOOL_TRANSFER_DRAFT, plan.tool());
        assertEquals(new BigDecimal("1000"), plan.amount());
        assertEquals("rahul", plan.target());
    }

    @Test
    void transferDraft_withoutAmount_isNotADraft() {
        assertEquals(LocalAssistantPlanner.TOOL_NONE, planner.plan("Send money to Rahul").tool());
    }

    @Test
    void greetingAndHelp() {
        assertEquals(LocalAssistantPlanner.TOOL_GREETING, planner.plan("Hi").tool());
        assertEquals(LocalAssistantPlanner.TOOL_HELP, planner.plan("How do I create an account?").tool());
        assertEquals(LocalAssistantPlanner.TOOL_HELP, planner.plan("What can you do?").tool());
    }

    @Test
    void unknown_isNone() {
        assertEquals(LocalAssistantPlanner.TOOL_NONE,
                planner.plan("What is the interest rate?").tool());
        assertEquals(LocalAssistantPlanner.TOOL_NONE, planner.plan("").tool());
        assertEquals(LocalAssistantPlanner.TOOL_NONE, planner.plan(null).tool());
        assertNull(planner.plan("What is the interest rate?").amount());
    }
}
