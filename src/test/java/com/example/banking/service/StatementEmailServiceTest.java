package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Properties;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

import com.example.banking.dto.TransactionResponse;
import com.example.banking.exception.EmailNotConfiguredException;
import com.example.banking.model.TransactionType;

import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;


@ExtendWith(MockitoExtension.class)
class StatementEmailServiceTest {

    @Mock
    private JavaMailSender mailSender;

    private StatementService.Statement statement() {
        TransactionResponse row = new TransactionResponse("tx-1", "acc-1", TransactionType.DEPOSIT,
                new BigDecimal("1000.00"), new BigDecimal("1000.00"), "salary",
                java.time.Instant.now());
        return new StatementService.Statement("123456789012", "SAVINGS",
                LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 31),
                BigDecimal.ZERO, new BigDecimal("1000.00"), List.of(row));
    }

    @Test
    void sendsStatementToOwnerWithAttachment() throws Exception {
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(message);
        StatementEmailService service =
                new StatementEmailService(mailSender, "springbank@example.com", "springbank@example.com");

        service.sendStatement("ankitpasvan208@gmail.com", statement(), "csv-bytes".getBytes(),
                "statement-123456789012-2026-12-01-to-2026-12-31.csv", "text/csv");

        ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mailSender).send(captor.capture());
        MimeMessage sent = captor.getValue();
        // A real mail sender calls saveChanges() before transmitting, which
        // writes the part headers (including the attachment's content type).
        sent.saveChanges();
        assertEquals("ankitpasvan208@gmail.com", sent.getRecipients(MimeMessage.RecipientType.TO)[0].toString());
        assertTrue(sent.getSubject().contains("123456789012"));
        assertTrue(sent.getContent() instanceof Multipart);
        Multipart parts = (Multipart) sent.getContent();
        assertEquals(2, parts.getCount());
        assertEquals("statement-123456789012-2026-12-01-to-2026-12-31.csv",
                parts.getBodyPart(1).getFileName());
        assertTrue(parts.getBodyPart(1).getContentType().startsWith("text/csv"));
    }

    @Test
    void notConfigured_throwsWithoutSending() {
        StatementEmailService service = new StatementEmailService(mailSender, "", "");

        assertThrows(EmailNotConfiguredException.class, () -> service.sendStatement(
                "ankitpasvan208@gmail.com", statement(), "csv".getBytes(),
                "statement-123456789012-2026-12-01-to-2026-12-31.csv", "text/csv"));

        verifyNoInteractions(mailSender);
    }

    @Test
    void mailServerFailure_throwsIllegalState() {
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(message);
        doThrow(new MailSendException("SMTP down")).when(mailSender).send(any(MimeMessage.class));
        StatementEmailService service =
                new StatementEmailService(mailSender, "springbank@example.com", "springbank@example.com");

        assertThrows(IllegalStateException.class, () -> service.sendStatement(
                "ankitpasvan208@gmail.com", statement(), "csv".getBytes(),
                "statement-123456789012-2026-12-01-to-2026-12-31.csv", "text/csv"));
    }
}
