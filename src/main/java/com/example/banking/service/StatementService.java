package com.example.banking.service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Service;

import com.example.banking.dto.TransactionResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.Account;
import com.example.banking.model.Transaction;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.TransactionSearchRepository;

@Service
public class StatementService {

    private static final int MAX_RANGE_DAYS = 366;
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd MMM yyyy");
    // PDFBox 3.x removed the FONT constants: fonts are built
    // from Standard14Fonts names instead.
    private static final PDType1Font FONT = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
    private static final PDType1Font FONT_BOLD = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

    private final AccountRepository accountRepository;
    private final TransactionSearchRepository transactionSearchRepository;

    public StatementService(AccountRepository accountRepository,
                            TransactionSearchRepository transactionSearchRepository) {
        this.accountRepository = accountRepository;
        this.transactionSearchRepository = transactionSearchRepository;
    }

    public Statement buildStatement(String accountId, String userId, LocalDate from, LocalDate to) {
        if (from == null || to == null) {
            throw new InvalidRequestException("Both 'from' and 'to' dates are required");
        }
        if (from.isAfter(to)) {
            throw new InvalidRequestException("'from' date must not be after 'to' date");
        }
        if (to.toEpochDay() - from.toEpochDay() > MAX_RANGE_DAYS) {
            throw new InvalidRequestException("Statement range must be at most " + MAX_RANGE_DAYS + " days");
        }
        // Covers BOTH "no such account" and "account exists but isn't yours" - reported
        // identically, so an account id's existence can't be discovered via this endpoint.
        if (!accountRepository.existsByIdAndUserId(accountId, userId)) {
            throw new ResourceNotFoundException("Account not found with id: " + accountId);
        }
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new ResourceNotFoundException("Account not found with id: " + accountId));

        Instant fromInstant = from.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant toExclusive = to.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();

        // Newest first from the repository; a statement reads oldest first.
        List<TransactionResponse> rows = transactionSearchRepository.searchAll(accountId, fromInstant, toExclusive)
                .reversed().stream().map(TransactionResponse::from).toList();

        BigDecimal openingBalance = transactionSearchRepository.findLastBefore(accountId, fromInstant)
                .map(Transaction::getBalanceAfter).orElse(BigDecimal.ZERO);
        BigDecimal closingBalance = rows.isEmpty()
                ? openingBalance
                : rows.get(rows.size() - 1).balanceAfter();

        return new Statement(account.getAccountNumber(), account.getAccountType().name(), from, to,
                openingBalance, closingBalance, rows);
    }

    public byte[] toCsv(Statement statement) {
        StringBuilder csv = new StringBuilder();
        csv.append("Date,Type,Description,Amount,Balance after\n");
        for (TransactionResponse row : statement.transactions()) {
            csv.append(DATE.format(row.createdAt().atZone(ZoneOffset.UTC))).append(',')
                    .append(row.type()).append(',')
                    .append(escapeCsv(row.description())).append(',')
                    .append(signedAmount(row)).append(',')
                    .append(row.balanceAfter()).append('\n');
        }
        return csv.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
    }

    public byte[] toPdf(Statement statement) {
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            PDPageContentStream content = new PDPageContentStream(document, page);
            float y = 750;
            y = line(content, y, FONT_BOLD, 16, "SpringBank — Account Statement");
            y = line(content, y - 6, FONT, 11,
                    "Account " + statement.accountNumber() + " (" + statement.accountType() + ")");
            y = line(content, y, FONT, 11,
                    "Period: " + DATE.format(statement.from()) + " to " + DATE.format(statement.to()));
            y = line(content, y, FONT, 11,
                    "Opening balance: " + statement.openingBalance() + "    Closing balance: "
                            + statement.closingBalance());
            y -= 14;
            y = line(content, y, FONT_BOLD, 10, "Date          Type            Description                     Amount       Balance");
            y -= 4;
            for (TransactionResponse row : statement.transactions()) {
                if (y < 60) {
                    content.close();
                    page = new PDPage(PDRectangle.A4);
                    document.addPage(page);
                    content = new PDPageContentStream(document, page);
                    y = 750;
                }
                String description = row.description() == null ? "" : row.description();
                if (description.length() > 28) {
                    description = description.substring(0, 25) + "...";
                }
                y = line(content, y, FONT, 10, String.format("%-12s  %-14s  %-28s  %10s  %10s",
                        DATE.format(row.createdAt().atZone(ZoneOffset.UTC)), row.type(), description,
                        signedAmount(row), row.balanceAfter()));
            }
            content.close();
            document.save(out);
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Could not generate the statement PDF", ex);
        }
    }

    private float line(PDPageContentStream content, float y, PDType1Font font, int size, String text)
            throws IOException {
        content.beginText();
        content.setFont(font, size);
        content.newLineAtOffset(50, y);
        content.showText(text);
        content.endText();
        return y - 16;
    }

    private String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    private BigDecimal signedAmount(TransactionResponse row) {
        return row.type() == TransactionType.WITHDRAWAL || row.type() == TransactionType.TRANSFER_OUT
                ? row.amount().negate()
                : row.amount();
    }

    public record Statement(
            String accountNumber,
            String accountType,
            LocalDate from,
            LocalDate to,
            BigDecimal openingBalance,
            BigDecimal closingBalance,
            List<TransactionResponse> transactions
    ) {
    }
}
