package com.example.banking.exception;


/** The server has no SMTP credentials configured, so it cannot send mail. Maps to 503. */
public class EmailNotConfiguredException extends RuntimeException {

    public EmailNotConfiguredException() {
        super("Email is not configured on this server yet.");
    }
}
