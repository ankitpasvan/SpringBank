package com.example.banking.service;

import java.math.BigDecimal;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import com.example.banking.dto.AuditLogResponse;
import com.example.banking.dto.PageResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.exception.ResourceNotFoundException;
import com.example.banking.model.AuditLog;
import com.example.banking.model.TransactionType;
import com.example.banking.repository.AccountRepository;
import com.example.banking.repository.AuditLogRepository;

@Service
public class AuditLogService {

    static final int MAX_PAGE_SIZE = 100;

    private final AuditLogRepository auditLogRepository;
    private final AccountRepository accountRepository;

    public AuditLogService(AuditLogRepository auditLogRepository, AccountRepository accountRepository) {
        this.auditLogRepository = auditLogRepository;
        this.accountRepository = accountRepository;
    }

    /**
     * Records one money move. Called from inside the money-movement
     * transaction (TransactionService / TransferService), so this save joins
     * that transaction: the audit row commits with the move and rolls back
     * with it. No @Transactional here - a new transaction would let the
     * audit row survive a failed move.
     */
    public void record(String userId, String accountId, TransactionType type, BigDecimal amount,
                       BigDecimal balanceAfter, String description, String toAccountId) {
        auditLogRepository.save(
                new AuditLog(userId, accountId, type, amount, balanceAfter, description, toAccountId));
    }

    public PageResponse<AuditLogResponse> findByAccountId(String accountId, String userId, int page, int size) {
        if (page < 0) {
            throw new InvalidRequestException("Page index must not be negative");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidRequestException("Page size must be between 1 and " + MAX_PAGE_SIZE);
        }
        // Covers BOTH "no such account" and "account exists but isn't yours" - reported
        // identically, so an account id's existence can't be discovered via this endpoint.
        if (!accountRepository.existsByIdAndUserId(accountId, userId)) {
            throw new ResourceNotFoundException("Account not found with id: " + accountId);
        }

        // id is a tie-breaker: two entries in the same millisecond still have a stable order
        Pageable pageable = PageRequest.of(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));

        Page<AuditLog> result = auditLogRepository.findByAccountId(accountId, pageable);

        return PageResponse.from(result.map(AuditLogResponse::from));
    }
}
