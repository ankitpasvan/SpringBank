package com.example.banking.exception;

import java.time.Instant;


/** The account is locked after too many failed login attempts. Maps to 423. */
public class AccountLockedException extends RuntimeException {

    public AccountLockedException(Instant lockedUntil) {
        super("Account is locked due to too many failed login attempts. Try again after " + lockedUntil + ".");
    }
}
