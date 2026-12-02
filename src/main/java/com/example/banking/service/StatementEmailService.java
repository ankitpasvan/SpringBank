package com.example.banking.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import com.example.banking.exception.EmailNotConfiguredException;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;


/**
 * Sends account statements by email. Statements go ONLY to the account
 * owner's own registered email address - the endpoint never takes a
 * recipient from the request, so the server cannot be used to mail
 * strangers. When no SMTP username is configured the service refuses
 * outright (503) instead of failing mid-send with a cryptic SMTP error.
 */
@Service
public class StatementEmailService {

    private final JavaMailSender mailSender;
    private final String username;
    private final String from;

    public StatementEmailService(JavaMailSender mailSender,
                                 @Value("${spring.mail.username:}") String username,
                                 @Value("${springbank.mail.from:${spring.mail.username:}}") String from) {
        this.mailSender = mailSender;
        this.username = username;
        this.from = from;
    }

    public boolean isConfigured() {
        return username != null && !username.isBlank();
    }

    /**
     * Sends the generated statement file to the account owner's email.
     *
     * @throws EmailNotConfiguredException when no SMTP credentials are configured
     * @throws IllegalStateException when the mail server rejects the message
     */
    public void sendStatement(String to, StatementService.Statement statement,
                              byte[] file, String filename, String contentType) {
        if (!isConfigured()) {
            throw new EmailNotConfiguredException();
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(from);
            helper.setTo(to);
            helper.setSubject("Your SpringBank statement — " + statement.accountNumber());
            helper.setText("Hi,\n\nYour SpringBank account statement for account "
                    + statement.accountNumber() + " (" + statement.accountType() + "), covering "
                    + statement.from() + " to " + statement.to() + ", is attached.\n\n"
                    + "SpringBank is a demo banking application — this statement is a record of demo activity only.");
            helper.addAttachment(filename, new ByteArrayResource(file), contentType);
            mailSender.send(message);
        } catch (MessagingException | MailException ex) {
            throw new IllegalStateException("Could not send the statement email", ex);
        }
    }
}
