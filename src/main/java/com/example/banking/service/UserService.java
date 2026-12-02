package com.example.banking.service;

import java.time.Instant;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.dto.RegisterRequest;
import com.example.banking.dto.UserResponse;
import com.example.banking.exception.AccountLockedException;
import com.example.banking.exception.DuplicateEmailException;
import com.example.banking.exception.InvalidCredentialsException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.User;
import com.example.banking.repository.UserRepository;

@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final int maxFailedAttempts;
    private final long lockDurationMs;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder,
                       TokenService tokenService,
                       @Value("${security.login-lockout.max-attempts:5}") int maxFailedAttempts,
                       @Value("${security.login-lockout.duration-ms:900000}") long lockDurationMs) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
        if (maxFailedAttempts <= 0) {
            throw new IllegalStateException("security.login-lockout.max-attempts must be positive");
        }
        if (lockDurationMs <= 0) {
            throw new IllegalStateException("security.login-lockout.duration-ms must be positive");
        }
        this.maxFailedAttempts = maxFailedAttempts;
        this.lockDurationMs = lockDurationMs;
    }

    public UserResponse register(RegisterRequest request) {
        // "Ankit@Example.com" and "ankit@example.com" must be the same account
        String email = request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEmail(email)) {
            throw new DuplicateEmailException(email);
        }

        String passwordHash = passwordEncoder.encode(request.password());
        User user = new User(request.name().trim(), email, passwordHash);

        try {
            User saved = userRepository.save(user);
            log.info("User registered with id={}", saved.getId());
            return UserResponse.from(saved);
        } catch (DuplicateKeyException ex) {
            // Two requests with the same email at the same time can both pass the
            // check above; the unique index catches the second one.
            throw new DuplicateEmailException(email);
        }
    }


    public UserResponse verifyCredentials(String email, String password) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        User user = userRepository.findByEmail(normalizedEmail).orElse(null);

        // A locked account must not let anyone test passwords against it, so the
        // lock is checked before the password - and only for accounts that exist,
        // so an unknown email still gets the generic 401 below.
        if (user != null && user.isLocked()) {
            throw new AccountLockedException(user.getLockedUntil());
        }

        String hashToCheck = user != null ? user.getPasswordHash() : DUMMY_HASH_FOR_TIMING_SAFETY;

        boolean passwordMatches = passwordEncoder.matches(password, hashToCheck);

        if (user == null || !passwordMatches) {
            if (user != null) {
                recordFailedLogin(user);
            }
            log.info("Login failed for email={}", normalizedEmail);
            throw new InvalidCredentialsException();
        }

        if (user.getFailedLoginAttempts() != 0 || user.getLockedUntil() != null) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
            userRepository.save(user);
        }

        log.info("Login succeeded for id={}", user.getId());
        return UserResponse.from(user);
    }

    private void recordFailedLogin(User user) {
        // A previous lock that has already expired stops counting: the next
        // failure starts a fresh run of attempts instead of re-locking at once.
        if (user.getLockedUntil() != null && user.getLockedUntil().isBefore(Instant.now())) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
        }
        int attempts = user.getFailedLoginAttempts() + 1;
        user.setFailedLoginAttempts(attempts);
        if (attempts >= maxFailedAttempts) {
            user.setLockedUntil(Instant.now().plusMillis(lockDurationMs));
            log.warn("Account locked for email={} after {} failed login attempts", user.getEmail(), attempts);
        }
        userRepository.save(user);
    }


    public UserResponse getProfile(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        return UserResponse.from(user);
    }

    public UserResponse updateProfile(String userId, String name) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        user.setName(name.trim());
        user.setUpdatedAt(Instant.now());
        User saved = userRepository.save(user);
        log.info("Profile updated for id={}", userId);
        return UserResponse.from(saved);
    }

    /**
     * Changes the password after proving the current one. A password change
     * ends every other session: all refresh tokens are revoked here, and the
     * controller also denies the access token used for this request.
     */
    @Transactional
    public void changePassword(String userId, String currentPassword, String newPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
        tokenService.revokeAllRefreshTokens(userId);
        log.info("Password changed for id={}", userId);
    }


    private static final String DUMMY_HASH_FOR_TIMING_SAFETY =
            "$2a$10$7EqJtq98hPqEX7fNZaFWoOhi5uD1DkY.i.9Q5B/D6UwynMBFhCynW";
}
