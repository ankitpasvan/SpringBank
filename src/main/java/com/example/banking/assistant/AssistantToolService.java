package com.example.banking.assistant;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.example.banking.dto.AccountResponse;
import com.example.banking.dto.BeneficiaryResponse;
import com.example.banking.dto.PageResponse;
import com.example.banking.dto.PotResponse;
import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.dto.TransactionResponse;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.TransactionSearchRepository;
import com.example.banking.service.AccountService;
import com.example.banking.service.BeneficiaryService;
import com.example.banking.service.SavingsPotService;
import com.example.banking.service.ScheduledTransferService;
import com.example.banking.service.TransactionHistoryService;

/**
 * The assistant's hands: every tool reads real data through the existing
 * services and repositories, scoped to the authenticated user. All tools
 * are READ-ONLY - the assistant never moves money, changes settings or
 * writes anything. The one exception is a transfer DRAFT, which is just
 * data for the chat UI; the user reviews and confirms it on the Transfer
 * page, where the normal transfer rules apply.
 *
 * Money math stays in BigDecimal, dates in UTC (the same conventions as
 * the statement export), and pot moves are excluded from spending/income
 * totals exactly like the Insights page does.
 */
@Service
public class AssistantToolService {

    public record CategorySpend(String id, String label, BigDecimal amount) {
    }

    public record BiggestExpense(String description, BigDecimal amount, java.time.Instant when) {
    }

    public record SpendingSummary(
            BigDecimal spent,
            BigDecimal received,
            int spentCount,
            int receivedCount,
            CategorySpend topCategory,
            List<CategorySpend> breakdown,
            BiggestExpense biggest) {
    }

    private final AccountService accountService;
    private final TransactionHistoryService transactionHistoryService;
    private final TransactionSearchRepository transactionSearchRepository;
    private final SavingsPotService savingsPotService;
    private final ScheduledTransferService scheduledTransferService;
    private final BeneficiaryService beneficiaryService;

    public AssistantToolService(AccountService accountService,
                                TransactionHistoryService transactionHistoryService,
                                TransactionSearchRepository transactionSearchRepository,
                                SavingsPotService savingsPotService,
                                ScheduledTransferService scheduledTransferService,
                                BeneficiaryService beneficiaryService) {
        this.accountService = accountService;
        this.transactionHistoryService = transactionHistoryService;
        this.transactionSearchRepository = transactionSearchRepository;
        this.savingsPotService = savingsPotService;
        this.scheduledTransferService = scheduledTransferService;
        this.beneficiaryService = beneficiaryService;
    }

    public List<AccountResponse> balances(String userId) {
        return accountService.getByUserId(userId);
    }

    /** The newest transactions across all of the user's accounts, newest first. */
    public List<TransactionResponse> recentTransactions(String userId, int limit) {
        List<TransactionResponse> all = new ArrayList<>();
        for (AccountResponse account : accountService.getByUserId(userId)) {
            PageResponse<TransactionResponse> page = transactionHistoryService.getHistory(
                    account.id(), userId, null, null, null, null, 0, 10);
            all.addAll(page.content());
        }
        all.sort(Comparator.comparing(TransactionResponse::createdAt).reversed()
                .thenComparing(Comparator.comparing(TransactionResponse::id).reversed()));
        return all.stream().limit(limit).toList();
    }

    /** This calendar month's spending, by the same rules as the Insights page. */
    public SpendingSummary spendingThisMonth(String userId) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate first = today.withDayOfMonth(1);
        java.time.Instant from = first.atStartOfDay(ZoneOffset.UTC).toInstant();
        java.time.Instant toExclusive = today.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();

        BigDecimal spent = BigDecimal.ZERO;
        BigDecimal received = BigDecimal.ZERO;
        int spentCount = 0;
        int receivedCount = 0;
        Map<String, BigDecimal> byCategory = new LinkedHashMap<>();
        Map<String, String> labels = new LinkedHashMap<>();
        BiggestExpense biggest = null;

        for (AccountResponse account : accountService.getByUserId(userId)) {
            for (var tx : transactionSearchRepository.searchAll(account.id(), from, toExclusive)) {
                TransactionCategorizer.Category category =
                        TransactionCategorizer.categorize(tx.getDescription(), tx.getType());
                if (TransactionCategorizer.isPot(category)) {
                    continue;
                }
                if (TransactionCategorizer.isOutgoing(tx.getType())) {
                    spent = spent.add(tx.getAmount());
                    spentCount++;
                    byCategory.merge(category.id(), tx.getAmount(), BigDecimal::add);
                    labels.putIfAbsent(category.id(), category.label());
                    if (biggest == null || tx.getAmount().compareTo(biggest.amount()) > 0) {
                        biggest = new BiggestExpense(
                                tx.getDescription() == null ? "Transaction" : tx.getDescription(),
                                tx.getAmount(), tx.getCreatedAt());
                    }
                } else {
                    received = received.add(tx.getAmount());
                    receivedCount++;
                }
            }
        }

        List<CategorySpend> breakdown = byCategory.entrySet().stream()
                .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
                .map(e -> new CategorySpend(e.getKey(), labels.get(e.getKey()), e.getValue()))
                .toList();
        CategorySpend top = breakdown.isEmpty() ? null : breakdown.get(0);
        return new SpendingSummary(spent, received, spentCount, receivedCount, top, breakdown, biggest);
    }

    public List<PotResponse> pots(String userId) {
        return savingsPotService.list(userId);
    }

    public List<ScheduledTransferResponse> schedules(String userId) {
        return scheduledTransferService.list(userId);
    }

    public List<BeneficiaryResponse> beneficiaries(String userId) {
        return beneficiaryService.list(userId);
    }

    /** One of the user's own accounts, by type ("savings"/"current") or last 4 digits. */
    public Optional<AccountResponse> findOwnAccount(String userId, String target) {
        if (target == null || target.isBlank()) {
            return Optional.empty();
        }
        String hint = target.toLowerCase(Locale.ROOT).trim();
        for (AccountResponse account : accountService.getByUserId(userId)) {
            if (hint.equals(account.accountType().name().toLowerCase(Locale.ROOT))) {
                return Optional.of(account);
            }
            if (hint.length() == 4 && hint.chars().allMatch(Character::isDigit)
                    && account.accountNumber().endsWith(hint)) {
                return Optional.of(account);
            }
        }
        return Optional.empty();
    }

    /** A saved beneficiary, by nickname or legal name (case-insensitive, contains). */
    public Optional<BeneficiaryResponse> findBeneficiary(String userId, String name) {
        if (name == null || name.isBlank()) {
            return Optional.empty();
        }
        String needle = name.toLowerCase(Locale.ROOT).trim();
        return beneficiaryService.list(userId).stream()
                .filter(b -> b.nickname().toLowerCase(Locale.ROOT).contains(needle)
                        || b.legalName().toLowerCase(Locale.ROOT).contains(needle))
                .findFirst();
    }

    /** The account a transfer would come FROM - the one with the highest balance. */
    public Optional<AccountResponse> richestAccount(String userId) {
        return accountService.getByUserId(userId).stream()
                .max(Comparator.comparing(AccountResponse::balance));
    }

    public static boolean isOutgoingType(TransactionType type) {
        return TransactionCategorizer.isOutgoing(type);
    }
}
