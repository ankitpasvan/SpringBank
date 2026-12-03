package com.example.banking.assistant;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.example.banking.assistant.AssistantToolService.SpendingSummary;
import com.example.banking.assistant.LocalAssistantPlanner.Plan;
import com.example.banking.dto.AccountResponse;
import com.example.banking.dto.BeneficiaryResponse;
import com.example.banking.dto.PotResponse;
import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.dto.TransactionResponse;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

/**
 * The assistant itself: rate limit, plan, execute grounded tools, answer.
 *
 * Two modes, same tools, same data:
 * <ul>
 *   <li>local (no Gemini key): the deterministic planner picks the tool and
 *       a template phrases the answer - always available, costs nothing;</li>
 *   <li>AI (key configured): the model classifies when the local planner
 *       finds nothing, and phrases data answers from the tool results. A
 *       failed LLM call falls back to the local answer with a notice.</li>
 * </ul>
 * The model never invents numbers (the compose prompt forbids it, and the
 * fallback is the template), and money never moves here - a transfer draft
 * is only data for the chat UI; the user confirms it on the Transfer page.
 */
@Service
public class AssistantService {

    private static final Logger log = LoggerFactory.getLogger(AssistantService.class);

    private static final BigDecimal MIN_AMOUNT = new BigDecimal("0.01");
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("1000000");
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.UK);

    static final String CAPABILITIES = "I can check your balances, show recent transactions, "
            + "summarise this month's spending, list your savings pots, scheduled transfers and "
            + "beneficiaries, and prepare a transfer between your own accounts for you to review. "
            + "Try: \"What's my balance?\" or \"Send ₹500 to my Current account\".";

    private final AssistantRateLimiter rateLimiter;
    private final LocalAssistantPlanner planner;
    private final AssistantToolService tools;
    private final LlmClient llm;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public AssistantService(AssistantRateLimiter rateLimiter,
                            LocalAssistantPlanner planner,
                            AssistantToolService tools,
                            LlmClient llm) {
        this.rateLimiter = rateLimiter;
        this.planner = planner;
        this.tools = tools;
        this.llm = llm;
    }

    public AssistantResponse chat(String userId, String message) {
        rateLimiter.checkAllowed(userId);
        String text = message == null ? "" : message.trim();

        Plan plan = planner.plan(text);
        if (LocalAssistantPlanner.TOOL_NONE.equals(plan.tool()) && llm.isConfigured()) {
            plan = classifyWithLlm(text);
        }

        Answer answer = execute(userId, text, plan);
        if (llm.isConfigured() && answer.composable()) {
            try {
                String composed = llm.compose(text, toolResultsJson(answer));
                return new AssistantResponse(composed, answer.toolsUsed(), answer.draft(), true, null);
            } catch (RuntimeException ex) {
                log.warn("AI compose failed, answering locally: {}", ex.getMessage());
                return new AssistantResponse(answer.reply(), answer.toolsUsed(), answer.draft(), false,
                        "The AI service is unavailable right now, so I answered from your account data directly.");
            }
        }
        return new AssistantResponse(answer.reply(), answer.toolsUsed(), answer.draft(), false, null);
    }

    private Plan classifyWithLlm(String text) {
        try {
            LlmClient.ClassifyResult result = llm.classify(text);
            if (result == null || result.tool() == null || result.tool().isBlank()) {
                return Plan.of(LocalAssistantPlanner.TOOL_NONE);
            }
            return new Plan(result.tool(), result.amount(), result.target());
        } catch (RuntimeException ex) {
            log.warn("AI classify failed, treating as no match: {}", ex.getMessage());
            return Plan.of(LocalAssistantPlanner.TOOL_NONE);
        }
    }

    private record Answer(String reply, List<String> toolsUsed, TransferDraft draft, boolean composable,
                          Map<String, Object> toolData) {
    }

    private Answer execute(String userId, String text, Plan plan) {
        return switch (plan.tool()) {
            case LocalAssistantPlanner.TOOL_BALANCES -> balancesAnswer(userId);
            case LocalAssistantPlanner.TOOL_RECENT -> recentAnswer(userId);
            case LocalAssistantPlanner.TOOL_SPENDING -> spendingAnswer(userId);
            case LocalAssistantPlanner.TOOL_POTS -> potsAnswer(userId);
            case LocalAssistantPlanner.TOOL_SCHEDULES -> schedulesAnswer(userId);
            case LocalAssistantPlanner.TOOL_BENEFICIARIES -> beneficiariesAnswer(userId);
            case LocalAssistantPlanner.TOOL_TRANSFER_DRAFT -> draftAnswer(userId, plan);
            case LocalAssistantPlanner.TOOL_HELP -> new Answer(
                    "Here is what I can do. " + CAPABILITIES, List.of(), null, false, Map.of());
            case LocalAssistantPlanner.TOOL_GREETING -> new Answer(
                    "Hello! " + CAPABILITIES, List.of(), null, false, Map.of());
            default -> new Answer("I am not sure what you need. " + CAPABILITIES,
                    List.of(), null, false, Map.of());
        };
    }

    private Answer balancesAnswer(String userId) {
        List<AccountResponse> accounts = tools.balances(userId);
        if (accounts.isEmpty()) {
            return new Answer("You have no accounts yet. Create one from the Accounts page to get started.",
                    List.of(LocalAssistantPlanner.TOOL_BALANCES), null, false, Map.of());
        }
        BigDecimal total = accounts.stream().map(AccountResponse::balance).reduce(BigDecimal.ZERO, BigDecimal::add);
        StringBuilder reply = new StringBuilder("Your total balance is ")
                .append(formatINR(total)).append(" across ").append(accounts.size())
                .append(accounts.size() == 1 ? " account:\n" : " accounts:\n");
        for (AccountResponse account : accounts) {
            reply.append("• ").append(label(account)).append(": ").append(formatINR(account.balance())).append('\n');
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("totalBalance", total);
        data.put("accounts", accounts.stream().map(a -> Map.of(
                "type", a.accountType().name(),
                "accountNumber", mask(a.accountNumber()),
                "balance", a.balance())).toList());
        return new Answer(reply.toString().trim(), List.of(LocalAssistantPlanner.TOOL_BALANCES), null, true, data);
    }

    private Answer recentAnswer(String userId) {
        List<TransactionResponse> rows = tools.recentTransactions(userId, 8);
        if (rows.isEmpty()) {
            return new Answer("No transactions yet - your first deposit will appear here.",
                    List.of(LocalAssistantPlanner.TOOL_RECENT), null, false, Map.of());
        }
        StringBuilder reply = new StringBuilder("Your recent transactions:\n");
        for (TransactionResponse tx : rows) {
            reply.append("• ").append(DATE.format(tx.createdAt().atZone(ZoneOffset.UTC))).append(" - ")
                    .append(tx.description() == null ? tx.type().name() : tx.description()).append(": ")
                    .append(signed(tx)).append('\n');
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("transactions", rows.stream().map(tx -> Map.of(
                "date", DATE.format(tx.createdAt().atZone(ZoneOffset.UTC)),
                "description", tx.description() == null ? tx.type().name() : tx.description(),
                "type", tx.type().name(),
                "amount", tx.amount())).toList());
        return new Answer(reply.toString().trim(), List.of(LocalAssistantPlanner.TOOL_RECENT), null, true, data);
    }

    private Answer spendingAnswer(String userId) {
        SpendingSummary summary = tools.spendingThisMonth(userId);
        if (summary.spentCount() == 0 && summary.receivedCount() == 0) {
            return new Answer("No spending this month yet.",
                    List.of(LocalAssistantPlanner.TOOL_SPENDING), null, false, Map.of());
        }
        StringBuilder reply = new StringBuilder("This month you spent ")
                .append(formatINR(summary.spent())).append(" in ").append(summary.spentCount())
                .append(summary.spentCount() == 1 ? " payment" : " payments")
                .append(" and received ").append(formatINR(summary.received())).append(".\n");
        if (summary.topCategory() != null) {
            reply.append("Biggest category: ").append(summary.topCategory().label()).append(" (")
                    .append(formatINR(summary.topCategory().amount())).append(").");
        }
        if (summary.biggest() != null) {
            reply.append("\nBiggest single expense: ")
                    .append(summary.biggest().description()).append(" - ")
                    .append(formatINR(summary.biggest().amount())).append('.');
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("spent", summary.spent());
        data.put("received", summary.received());
        data.put("spentCount", summary.spentCount());
        data.put("receivedCount", summary.receivedCount());
        data.put("breakdown", summary.breakdown().stream().map(c -> Map.of(
                "category", c.label(), "amount", c.amount())).toList());
        if (summary.biggest() != null) {
            data.put("biggestExpense", Map.of(
                    "description", summary.biggest().description(), "amount", summary.biggest().amount()));
        }
        return new Answer(reply.toString().trim(), List.of(LocalAssistantPlanner.TOOL_SPENDING), null, true, data);
    }

    private Answer potsAnswer(String userId) {
        List<PotResponse> pots = tools.pots(userId);
        if (pots.isEmpty()) {
            return new Answer("You have no savings pots yet. Create one from the Savings Pots page.",
                    List.of(LocalAssistantPlanner.TOOL_POTS), null, false, Map.of());
        }
        BigDecimal total = pots.stream().map(PotResponse::balance).reduce(BigDecimal.ZERO, BigDecimal::add);
        StringBuilder reply = new StringBuilder("You have ").append(pots.size())
                .append(pots.size() == 1 ? " pot" : " pots").append(", ")
                .append(formatINR(total)).append(" saved in total:\n");
        for (PotResponse pot : pots) {
            reply.append("• ").append(pot.name()).append(": ").append(formatINR(pot.balance()));
            if (pot.targetAmount() != null && pot.targetAmount().compareTo(BigDecimal.ZERO) > 0) {
                reply.append(" of ").append(formatINR(pot.targetAmount())).append(" target");
            }
            reply.append('\n');
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("totalSaved", total);
        data.put("pots", pots.stream().map(p -> Map.of(
                "name", p.name(), "balance", p.balance(),
                "target", p.targetAmount() == null ? BigDecimal.ZERO : p.targetAmount())).toList());
        return new Answer(reply.toString().trim(), List.of(LocalAssistantPlanner.TOOL_POTS), null, true, data);
    }

    private Answer schedulesAnswer(String userId) {
        List<ScheduledTransferResponse> schedules = tools.schedules(userId);
        if (schedules.isEmpty()) {
            return new Answer("No scheduled transfers. Set one up from the Scheduled page to repeat a transfer automatically.",
                    List.of(LocalAssistantPlanner.TOOL_SCHEDULES), null, false, Map.of());
        }
        long active = schedules.stream().filter(ScheduledTransferResponse::active).count();
        StringBuilder reply = new StringBuilder("You have ").append(schedules.size())
                .append(schedules.size() == 1 ? " scheduled transfer" : " scheduled transfers")
                .append(" (").append(active).append(" active):\n");
        for (ScheduledTransferResponse s : schedules) {
            reply.append("• ").append(formatINR(s.amount())).append(" ")
                    .append(s.frequency().name().toLowerCase(Locale.ROOT))
                    .append(" from ").append(mask(s.fromAccountNumber()))
                    .append(" to ").append(mask(s.toAccountNumber()))
                    .append(", next run ").append(s.nextRunDate())
                    .append(s.active() ? "" : " (paused)").append('\n');
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("schedules", schedules.stream().map(s -> Map.of(
                "amount", s.amount(), "frequency", s.frequency().name(),
                "from", mask(s.fromAccountNumber()), "to", mask(s.toAccountNumber()),
                "nextRunDate", s.nextRunDate().toString(), "active", s.active())).toList());
        return new Answer(reply.toString().trim(), List.of(LocalAssistantPlanner.TOOL_SCHEDULES), null, true, data);
    }

    private Answer beneficiariesAnswer(String userId) {
        List<BeneficiaryResponse> people = tools.beneficiaries(userId);
        if (people.isEmpty()) {
            return new Answer("No beneficiaries saved yet. Add one from the Beneficiaries page.",
                    List.of(LocalAssistantPlanner.TOOL_BENEFICIARIES), null, false, Map.of());
        }
        StringBuilder reply = new StringBuilder("Your beneficiaries:\n");
        for (BeneficiaryResponse b : people) {
            reply.append("• ").append(b.nickname()).append(" (").append(b.legalName()).append(") - ")
                    .append(mask(b.accountNumber()))
                    .append(b.verified() ? " - verified" : " - not verified").append('\n');
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("beneficiaries", people.stream().map(b -> Map.of(
                "nickname", b.nickname(), "legalName", b.legalName(),
                "accountNumber", mask(b.accountNumber()), "verified", b.verified())).toList());
        return new Answer(reply.toString().trim(), List.of(LocalAssistantPlanner.TOOL_BENEFICIARIES), null, true, data);
    }

    private Answer draftAnswer(String userId, Plan plan) {
        if (plan.target() == null || plan.target().isBlank()) {
            return new Answer("To prepare a transfer I need an amount and a destination, for example: "
                    + "\"Send \u20B9500 to my Current account\".",
                    List.of(), null, false, Map.of());
        }
        if (plan.amount() == null || plan.amount().compareTo(MIN_AMOUNT) < 0
                || plan.amount().compareTo(MAX_AMOUNT) > 0) {
            return new Answer("The amount must be between ₹0.01 and ₹10,00,000. Try again, for example: \"Send ₹500 to my Current account\".",
                    List.of(), null, false, Map.of());
        }
        Optional<AccountResponse> own = tools.findOwnAccount(userId, plan.target());
        if (own.isPresent()) {
            AccountResponse to = own.get();
            TransferDraft draft = new TransferDraft(to.id(), mask(to.accountNumber()),
                    label(to), plan.amount(), "Transfer via assistant");
            String reply = "I have prepared a transfer of " + formatINR(plan.amount())
                    + " to your " + label(to) + ". I have not sent anything - "
                    + "review it on the Transfer page and confirm there.";
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("draft", Map.of("to", label(to), "toAccount", mask(to.accountNumber()),
                    "amount", plan.amount()));
            return new Answer(reply, List.of(LocalAssistantPlanner.TOOL_TRANSFER_DRAFT), draft, true, data);
        }
        Optional<BeneficiaryResponse> person = tools.findBeneficiary(userId, plan.target());
        if (person.isPresent()) {
            return new Answer("I found " + person.get().nickname()
                    + " in your beneficiaries, but I cannot send money to them from here: "
                    + "SpringBank transfers move money between SpringBank accounts. To send to "
                    + person.get().nickname()
                    + ", open the Transfer page with their SpringBank account ID. I can move money "
                    + "between your own accounts - try \"Send ₹500 to my Current account\".",
                    List.of(LocalAssistantPlanner.TOOL_TRANSFER_DRAFT), null, false, Map.of());
        }
        return new Answer("I could not find an account or beneficiary matching \"" + plan.target()
                + "\". Check the name, or add them on the Beneficiaries page. To move money between "
                + "your own accounts, try \"Send ₹500 to my Current account\".",
                List.of(), null, false, Map.of());
    }

    private String toolResultsJson(Answer answer) {
        try {
            return objectMapper.writeValueAsString(answer.toolData());
        } catch (JacksonException ex) {
            log.warn("Could not serialise tool results for the AI compose step");
            return "{}";
        }
    }

    private String signed(TransactionResponse tx) {
        BigDecimal amount = AssistantToolService.isOutgoingType(tx.type()) ? tx.amount().negate() : tx.amount();
        return (amount.signum() < 0 ? "- " : "+ ") + formatINR(amount.abs());
    }

    static String formatINR(BigDecimal amount) {
        return NumberFormat.getCurrencyInstance(new Locale("en", "IN")).format(amount);
    }

    static String mask(String accountNumber) {
        if (accountNumber == null || accountNumber.length() <= 4) {
            return "••••";
        }
        return "•••• " + accountNumber.substring(accountNumber.length() - 4);
    }

    static String label(AccountResponse account) {
        String type = account.accountType().name().toLowerCase(Locale.ROOT);
        type = Character.toUpperCase(type.charAt(0)) + type.substring(1);
        return type + " •••• " + account.accountNumber().substring(account.accountNumber().length() - 4);
    }
}
