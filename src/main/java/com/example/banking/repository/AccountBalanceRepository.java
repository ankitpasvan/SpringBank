package com.example.banking.repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;

import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.model.Account;


@Repository
public class AccountBalanceRepository {

    @PersistenceContext
    private EntityManager entityManager;


    @Transactional
    public Optional<Account> deposit(String accountId, String userId, BigDecimal amount) {
        Account account = findOwnedForUpdate(accountId, userId);
        if (account == null) {
            return Optional.empty();
        }
        account.setBalance(account.getBalance().add(amount));
        account.setUpdatedAt(Instant.now());
        return Optional.of(account);
    }

    /**
     * Subtracts the amount ONLY IF the account belongs to userId AND balance >= amount (the
     * ownership check, the balance check and the update all happen while the row is locked,
     * so the balance can never go negative and ownership can never be bypassed by a race).
     * Returns empty if the account does not exist, is not owned by userId, or has too
     * little balance.
     */
    @Transactional
    public Optional<Account> withdraw(String accountId, String userId, BigDecimal amount) {
        Account account = findOwnedForUpdate(accountId, userId);
        if (account == null || account.getBalance().compareTo(amount) < 0) {
            return Optional.empty();
        }
        account.setBalance(account.getBalance().subtract(amount));
        account.setUpdatedAt(Instant.now());
        return Optional.of(account);
    }


    private Account findOwnedForUpdate(String accountId, String userId) {
        Account account = entityManager.find(Account.class, accountId, LockModeType.PESSIMISTIC_WRITE);
        if (account == null || !account.getUserId().equals(userId)) {
            return null;
        }
        // Re-read the locked row: the caller may already have loaded this
        // account in the same persistence context (e.g. TransferService loads
        // the receiver before debiting the sender). A locked find() returns
        // that cached instance WITHOUT re-reading the row, so without this
        // refresh every concurrent writer would compute from the same stale
        // balance and all but one credit would be lost (last writer wins).
        // Flush first: the row may exist only in this persistence context
        // (created and not yet flushed, as in the repository's own tests) -
        // refresh() throws EntityNotFoundException when there is no row yet.
        entityManager.flush();
        entityManager.refresh(account);
        return account;
    }
}
