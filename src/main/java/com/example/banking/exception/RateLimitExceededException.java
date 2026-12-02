package com.example.banking.exception;


/** Too many login attempts from one IP address inside the rate-limit window. Maps to 429. */
public class RateLimitExceededException extends RuntimeException {

    public RateLimitExceededException(int maxAttempts, long windowMs) {
        super("Too many login attempts. Please try again in " + (windowMs / 60000) + " minutes.");
    }

    public RateLimitExceededException(String message) {
        super(message);
    }
}
