package com.example.banking.assistant;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;

/**
 * Deterministic intent matching for the assistant: no LLM, no guessing.
 * The planner only decides WHICH grounded tool answers the message (and,
 * for a transfer draft, the amount and the target hint). Every number in
 * the final reply comes from the tool's real data, never from this class.
 *
 * A transfer draft is the one plan with arguments: it needs BOTH an amount
 * and a target. The target is either one of the user's own accounts
 * ("savings", "current", or the last 4 digits of an account number) or a
 * person's name - the service resolves it and explains honestly when the
 * target cannot be a transfer destination (SpringBank transfers only move
 * money between SpringBank accounts).
 */
@Component
public class LocalAssistantPlanner {

    public static final String TOOL_BALANCES = "balances";
    public static final String TOOL_RECENT = "recent_transactions";
    public static final String TOOL_SPENDING = "spending_summary";
    public static final String TOOL_POTS = "pots";
    public static final String TOOL_SCHEDULES = "scheduled_transfers";
    public static final String TOOL_BENEFICIARIES = "beneficiaries";
    public static final String TOOL_TRANSFER_DRAFT = "transfer_draft";
    public static final String TOOL_HELP = "help";
    public static final String TOOL_GREETING = "greeting";
    public static final String TOOL_NONE = "none";

    public record Plan(String tool, BigDecimal amount, String target) {
        public static Plan of(String tool) {
            return new Plan(tool, null, null);
        }
    }

    private static final Pattern AMOUNT = Pattern.compile("(\\d[\\d,]*(?:\\.\\d{1,2})?)");
    private static final Pattern TRANSFER_VERB = Pattern.compile("\\b(send|pay|transfer|bhej|bhejo|move)\\b");

    public Plan plan(String message) {
        if (message == null || message.isBlank()) {
            return Plan.of(TOOL_NONE);
        }
        String text = message.toLowerCase(Locale.ROOT).trim();

        Plan draft = transferDraft(text);
        if (draft != null) {
            return draft;
        }
        if (text.contains("balance") || text.contains("kitna") && text.contains("paisa")
                || text.contains("how much money") || text.contains("mere paise")
                || text.contains("total balance")) {
            return Plan.of(TOOL_BALANCES);
        }
        if (text.contains("spend") || text.contains("kharch") || text.contains("where did")
                || text.contains("kahan gaya") || text.contains("categor") || text.contains("kitna kharcha")) {
            return Plan.of(TOOL_SPENDING);
        }
        if (text.contains("transaction") || text.contains("recent") || text.contains("history")
                || text.contains("last ") || text.contains("latest") || text.contains("pichhle")
                || text.contains("statement")) {
            return Plan.of(TOOL_RECENT);
        }
        if (text.contains("pot") || text.contains("savings goal") || text.contains("goal")) {
            return Plan.of(TOOL_POTS);
        }
        if (text.contains("schedul") || text.contains("recurr") || text.contains("standing instruction")
                || text.contains("auto-deposit") || text.contains("auto deposit")) {
            return Plan.of(TOOL_SCHEDULES);
        }
        if (text.contains("beneficiar") || text.contains("payee") || text.contains("saved people")
                || text.contains("saved contacts")) {
            return Plan.of(TOOL_BENEFICIARIES);
        }
        if (text.contains("how") || text.contains("kaise") || text.contains("help") || text.contains("madad")
                || text.contains("what can you") || text.contains("kya kar sakte")) {
            return Plan.of(TOOL_HELP);
        }
        if (text.startsWith("hi") || text.startsWith("hello") || text.startsWith("hey")
                || text.startsWith("namaste") || text.startsWith("namaskar")) {
            return Plan.of(TOOL_GREETING);
        }
        return Plan.of(TOOL_NONE);
    }

    /**
     * "Send ₹500 to my Current account" / "Rahul ko 500 bhej" / "Pay 1000 to
     * savings". Returns null when the message is not a transfer request, or
     * when it has no usable amount - the service then answers with guidance
     * instead of a half-built draft.
     */
    private Plan transferDraft(String text) {
        if (!TRANSFER_VERB.matcher(text).find()) {
            return null;
        }
        Matcher amount = AMOUNT.matcher(text);
        if (!amount.find()) {
            return null;
        }
        BigDecimal value;
        try {
            value = new BigDecimal(amount.group(1).replace(",", ""));
        } catch (NumberFormatException ex) {
            return null;
        }
        if (value.signum() <= 0) {
            return null;
        }
        String target = extractTarget(text);
        if (target == null || target.isBlank()) {
            return null;
        }
        return new Plan(TOOL_TRANSFER_DRAFT, value, target);
    }

    /**
     * English order puts the target after "to" ("Send 500 to my Current
     * account"); Hinglish puts it before "ko" ("Rahul ko 1000 bhej"). The
     * "ko" side has the amount in it, so digits and verbs are stripped
     * there; the "to" side keeps digits, because a 4-digit tail ("...4821")
     * is a valid last-4 target. "my current account" collapses to
     * "current"; "savings account" to "savings". At most 3 words.
     */
    private String extractTarget(String text) {
        int to = text.indexOf(" to ");
        if (to >= 0) {
            return cleanTarget(text.substring(to + 4), false);
        }
        int ko = text.indexOf(" ko ");
        if (ko >= 0) {
            return cleanTarget(text.substring(0, ko), true);
        }
        return null;
    }

    private String cleanTarget(String segment, boolean stripAmounts) {
        String rest = segment.trim();
        int from = rest.indexOf(" from ");
        if (from >= 0) {
            rest = rest.substring(0, from).trim();
        }
        if (stripAmounts) {
            rest = rest.replaceAll("\\d[\\d,]*(?:\\.\\d{1,2})?", " ");
        }
        rest = rest.replaceAll("\\b(send|pay|transfer|bhej|bhejo|move)\\b", " ")
                .replaceAll("[?.!,]+", " ").trim().replaceAll("\\s+", " ");
        if (rest.isEmpty()) {
            return null;
        }
        String[] words = rest.split("\\s+");
        if (words.length > 3) {
            rest = String.join(" ", words[0], words[1], words[2]);
        }
        rest = rest.replaceFirst("^my\\s+", "");
        if (rest.contains("current")) {
            return "current";
        }
        if (rest.contains("savings")) {
            return "savings";
        }
        return rest.isEmpty() ? null : rest;
    }
}
