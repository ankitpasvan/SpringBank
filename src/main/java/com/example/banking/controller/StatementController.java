package com.example.banking.controller;

import java.security.Principal;
import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.banking.dto.StatementEmailResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.service.StatementEmailRateLimiter;
import com.example.banking.service.StatementEmailService;
import com.example.banking.service.StatementService;
import com.example.banking.service.UserService;

@RestController
@RequestMapping("/api/accounts/{accountId}/statement")
public class StatementController {

    private final StatementService statementService;
    private final UserService userService;
    private final StatementEmailService statementEmailService;
    private final StatementEmailRateLimiter statementEmailRateLimiter;

    public StatementController(StatementService statementService,
                               UserService userService,
                               StatementEmailService statementEmailService,
                               StatementEmailRateLimiter statementEmailRateLimiter) {
        this.statementService = statementService;
        this.userService = userService;
        this.statementEmailService = statementEmailService;
        this.statementEmailRateLimiter = statementEmailRateLimiter;
    }

    @GetMapping
    public ResponseEntity<byte[]> downloadStatement(
            Principal principal,
            @PathVariable("accountId") String accountId,
            @RequestParam(name = "from", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(name = "to", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(name = "format", defaultValue = "csv") String format) {
        // Default: the current calendar month, up to today.
        LocalDate today = LocalDate.now();
        LocalDate fromDate = from != null ? from : today.withDayOfMonth(1);
        LocalDate toDate = to != null ? to : today;

        StatementService.Statement statement =
                statementService.buildStatement(accountId, principal.getName(), fromDate, toDate);

        byte[] body;
        MediaType contentType;
        String extension;
        if ("csv".equalsIgnoreCase(format)) {
            body = statementService.toCsv(statement);
            contentType = MediaType.parseMediaType("text/csv");
            extension = "csv";
        } else if ("pdf".equalsIgnoreCase(format)) {
            body = statementService.toPdf(statement);
            contentType = MediaType.APPLICATION_PDF;
            extension = "pdf";
        } else {
            throw new InvalidRequestException("Format must be 'csv' or 'pdf'");
        }

        String filename = "statement-" + statement.accountNumber() + "-" + fromDate + "-to-" + toDate
                + "." + extension;
        return ResponseEntity.ok()
                .contentType(contentType)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(body);
    }

    // Emails the statement for the same range to the account owner's own
    // registered email address. The recipient never comes from the request,
    // so the endpoint cannot be used to mail anyone else.
    @PostMapping("/email")
    public ResponseEntity<StatementEmailResponse> emailStatement(
            Principal principal,
            @PathVariable("accountId") String accountId,
            @RequestParam(name = "from", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(name = "to", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(name = "format", defaultValue = "csv") String format) {
        if (!"csv".equalsIgnoreCase(format) && !"pdf".equalsIgnoreCase(format)) {
            throw new InvalidRequestException("Format must be 'csv' or 'pdf'");
        }
        statementEmailRateLimiter.checkAllowed(principal.getName());

        // Default: the current calendar month, up to today.
        LocalDate today = LocalDate.now();
        LocalDate fromDate = from != null ? from : today.withDayOfMonth(1);
        LocalDate toDate = to != null ? to : today;

        StatementService.Statement statement =
                statementService.buildStatement(accountId, principal.getName(), fromDate, toDate);

        String extension = "csv".equalsIgnoreCase(format) ? "csv" : "pdf";
        String contentType = "csv".equalsIgnoreCase(format) ? "text/csv" : "application/pdf";
        byte[] body = "csv".equalsIgnoreCase(format)
                ? statementService.toCsv(statement)
                : statementService.toPdf(statement);
        String filename = "statement-" + statement.accountNumber() + "-" + fromDate + "-to-" + toDate
                + "." + extension;

        String email = userService.getProfile(principal.getName()).email();
        statementEmailService.sendStatement(email, statement, body, filename, contentType);
        return ResponseEntity.ok(new StatementEmailResponse(email, extension, fromDate, toDate,
                statement.transactions().size()));
    }
}
