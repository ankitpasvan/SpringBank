package com.example.banking.assistant;

import java.util.List;
import java.util.Locale;

import com.example.banking.model.TransactionType;

/**
 * The backend mirror of the frontend's rule-based categorization
 * ({@code src/utils/categories.js}): a transaction's category comes from its
 * description (keyword match, in the order below), with the type as the
 * fallback. There is no stored category and no ML - the rules are the whole
 * engine, so every assignment is explainable. The keyword lists and the
 * order MUST stay in sync with the frontend; if one changes, change both.
 */
public final class TransactionCategorizer {

    public record Category(String id, String label) {
    }

    public static final Category POTS = new Category("pots", "Savings Pots");
    public static final Category FOOD = new Category("food", "Food & Dining");
    public static final Category TRANSPORT = new Category("transport", "Transport");
    public static final Category BILLS = new Category("bills", "Bills & Utilities");
    public static final Category ENTERTAINMENT = new Category("entertainment", "Entertainment");
    public static final Category HEALTH = new Category("health", "Health");
    public static final Category SHOPPING = new Category("shopping", "Shopping");
    public static final Category TRANSFERS = new Category("transfers", "Transfers");
    public static final Category INCOME = new Category("income", "Income");
    public static final Category OTHER = new Category("other", "Other");

    private record Rule(Category category, List<String> keywords) {
    }

    private static final List<Rule> RULES = List.of(
            new Rule(FOOD, List.of("restaurant", "cafe", "coffee", "pizza", "burger", "food", "grocer",
                    "supermarket", "zomato", "swiggy", "dinner", "lunch", "breakfast", "bakery", "chai",
                    "biryani", "snack")),
            new Rule(TRANSPORT, List.of("uber", "ola", "petrol", "diesel", "metro", "bus", "train",
                    "flight", "taxi", "parking", "fuel", "toll", "cab")),
            new Rule(BILLS, List.of("electricity", "water bill", "internet", "broadband", "recharge",
                    "rent", "gas bill", "phone bill", "utility", "dth")),
            new Rule(ENTERTAINMENT, List.of("movie", "cinema", "netflix", "spotify", "prime video",
                    "game", "concert", "ticket", "streaming")),
            new Rule(HEALTH, List.of("pharmacy", "hospital", "doctor", "medicine", "medical", "gym",
                    "fitness", "clinic", "chemist")),
            new Rule(SHOPPING, List.of("amazon", "flipkart", "shopping", "clothes", "shoes", "mall",
                    "book", "electronics", "mobile", "fashion", "myntra")),
            new Rule(TRANSFERS, List.of("transfer", "sent to", "upi")),
            new Rule(INCOME, List.of("salary", "freelance", "refund", "gift", "interest", "bonus",
                    "payout", "advance")));

    private TransactionCategorizer() {
    }

    public static Category categorize(String description, TransactionType type) {
        String desc = description == null ? "" : description.toLowerCase(Locale.ROOT);
        // Pot movements are moves between the account and a pot - never spending
        // or income - so they are caught by prefix before any keyword can claim
        // them ("Holiday fund" must not become Food & Dining).
        if (desc.startsWith("pot deposit:") || desc.startsWith("pot withdrawal:")) {
            return POTS;
        }
        for (Rule rule : RULES) {
            for (String keyword : rule.keywords()) {
                if (desc.contains(keyword)) {
                    return rule.category();
                }
            }
        }
        // No keyword matched: fall back to the transaction type.
        if (type == TransactionType.DEPOSIT) {
            return INCOME;
        }
        if (type == TransactionType.TRANSFER_IN) {
            return TRANSFERS;
        }
        return OTHER;
    }

    /** WITHDRAWAL and TRANSFER_OUT are money leaving the account. */
    public static boolean isOutgoing(TransactionType type) {
        return type == TransactionType.WITHDRAWAL || type == TransactionType.TRANSFER_OUT;
    }

    /** Pot moves are not spending or income - they stay out of the totals. */
    public static boolean isPot(Category category) {
        return POTS.equals(category);
    }
}
