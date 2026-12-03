package com.example.banking.assistant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import com.example.banking.model.TransactionType;

class TransactionCategorizerTest {

    @Test
    void potPrefix_winsOverKeywords() {
        // "Holiday fund" would match Food via "holiday"? No - but a pot named
        // "Food fund" must never become Food & Dining: the prefix check wins.
        assertEquals(TransactionCategorizer.POTS,
                TransactionCategorizer.categorize("Pot deposit: Food fund", TransactionType.WITHDRAWAL));
        assertEquals(TransactionCategorizer.POTS,
                TransactionCategorizer.categorize("Pot withdrawal: Holiday", TransactionType.DEPOSIT));
    }

    @Test
    void keywords_matchInOrder() {
        assertEquals(TransactionCategorizer.FOOD,
                TransactionCategorizer.categorize("Groceries at supermarket", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.TRANSPORT,
                TransactionCategorizer.categorize("Uber ride", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.BILLS,
                TransactionCategorizer.categorize("Electricity bill", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.ENTERTAINMENT,
                TransactionCategorizer.categorize("Netflix", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.HEALTH,
                TransactionCategorizer.categorize("Pharmacy", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.SHOPPING,
                TransactionCategorizer.categorize("Amazon order", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.TRANSFERS,
                TransactionCategorizer.categorize("Transfer to Rahul", TransactionType.TRANSFER_OUT));
        assertEquals(TransactionCategorizer.INCOME,
                TransactionCategorizer.categorize("Salary", TransactionType.DEPOSIT));
    }

    @Test
    void bills_beforeShopping_soRechargeIsBills() {
        // "Mobile recharge" contains both "mobile" (shopping) and "recharge" (bills).
        assertEquals(TransactionCategorizer.BILLS,
                TransactionCategorizer.categorize("Mobile recharge", TransactionType.TRANSFER_OUT));
    }

    @Test
    void typeFallback_whenNoKeywordMatches() {
        assertEquals(TransactionCategorizer.INCOME,
                TransactionCategorizer.categorize("Something unknown", TransactionType.DEPOSIT));
        assertEquals(TransactionCategorizer.TRANSFERS,
                TransactionCategorizer.categorize("Something unknown", TransactionType.TRANSFER_IN));
        assertEquals(TransactionCategorizer.OTHER,
                TransactionCategorizer.categorize("Something unknown", TransactionType.WITHDRAWAL));
        assertEquals(TransactionCategorizer.OTHER,
                TransactionCategorizer.categorize(null, TransactionType.WITHDRAWAL));
    }

    @Test
    void isOutgoing_matchesFrontendRule() {
        assertTrue(TransactionCategorizer.isOutgoing(TransactionType.WITHDRAWAL));
        assertTrue(TransactionCategorizer.isOutgoing(TransactionType.TRANSFER_OUT));
        assertFalse(TransactionCategorizer.isOutgoing(TransactionType.DEPOSIT));
        assertFalse(TransactionCategorizer.isOutgoing(TransactionType.TRANSFER_IN));
    }
}
