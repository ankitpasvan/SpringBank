package com.example.banking.service;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.banking.exception.IdempotencyInProgressException;
import com.example.banking.model.IdempotencyRecord;
import com.example.banking.model.IdempotencyStatus;
import com.example.banking.repository.IdempotencyRecordRepository;


@Service
public class IdempotencyService {

    private static final Logger log = LoggerFactory.getLogger(IdempotencyService.class);

    // Redis fast-path: completed results are cached under
    // idem:<userId>:<key>:<fingerprint> -> <resultTransactionId>:<toAccountId>
    private static final String REDIS_KEY_PREFIX = "idem:";
    private static final Duration REDIS_TTL = Duration.ofHours(24);

    private final IdempotencyRecordRepository idempotencyRecordRepository;
    private final RedisClient redisClient;
    // Self-injection (via the Spring proxy) so findExistingClaim() below really runs in its
    // own fresh transaction - a direct this.findExistingClaim() call would bypass the proxy
    // and silently inherit the poisoned transaction of the catch block.
    private final IdempotencyService self;

    public IdempotencyService(IdempotencyRecordRepository idempotencyRecordRepository,
                              RedisClient redisClient) {
        this(idempotencyRecordRepository, null, redisClient);
    }

    @Autowired
    public IdempotencyService(IdempotencyRecordRepository idempotencyRecordRepository,
                              @Lazy IdempotencyService self, RedisClient redisClient) {
        this.idempotencyRecordRepository = idempotencyRecordRepository;
        this.redisClient = redisClient;
        this.self = self;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public IdempotencyRecord claim(String userId, String idempotencyKey, String requestFingerprint) {
        // Fast-path: a completed result for this exact (user, key, fingerprint)
        // is cached in Redis. The fingerprint is part of the key, so a different
        // request can never replay this result - it falls through to the
        // database, which returns the 409 conflict as before.
        Optional<String> cached = redisClient.get(redisKey(userId, idempotencyKey, requestFingerprint));
        if (cached.isPresent()) {
            IdempotencyRecord replay = parseCachedResult(userId, idempotencyKey, requestFingerprint, cached.get());
            if (replay != null) {
                log.info("Idempotency replay served from Redis for userId={}, key={}", userId, idempotencyKey);
                return replay;
            }
        }
        try {
            IdempotencyRecord record =
                    idempotencyRecordRepository.save(new IdempotencyRecord(userId, idempotencyKey,
                            requestFingerprint));
            idempotencyRecordRepository.flush();
            return record;
        } catch (DuplicateKeyException ex) {

            IdempotencyService proxy = (self != null) ? self : this;
            return proxy.findExistingClaim(userId, idempotencyKey);
        }
    }


    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public IdempotencyRecord findExistingClaim(String userId, String idempotencyKey) {
        IdempotencyRecord existing = idempotencyRecordRepository
                .findByUserIdAndIdempotencyKey(userId, idempotencyKey)
                .orElseThrow(() -> new IllegalStateException(
                        "Idempotency claim vanished for key: " + idempotencyKey));

        if (existing.getStatus() == IdempotencyStatus.IN_PROGRESS) {
            throw new IdempotencyInProgressException();
        }

        return existing;
    }


    public String ensureFingerprint(String recordId, String fingerprint) {
        IdempotencyRecord record = idempotencyRecordRepository.findById(recordId)
                .orElseThrow(() -> new IllegalStateException("Idempotency record not found: " + recordId));
        if (record.getRequestFingerprint() != null) {
            return record.getRequestFingerprint();
        }
        record.setRequestFingerprint(fingerprint);
        idempotencyRecordRepository.save(record);
        return fingerprint;
    }

    /** Marks a claimed record as completed, storing what later replays should return. */
    public void markCompleted(String recordId, String resultTransactionId, String toAccountId) {
        IdempotencyRecord record = idempotencyRecordRepository.findById(recordId)
                .orElseThrow(() -> new IllegalStateException("Idempotency record not found: " + recordId));
        record.markCompleted(resultTransactionId, toAccountId);
        idempotencyRecordRepository.save(record);
        // Cache the completed result so the next identical request replays from
        // Redis without touching the database. Best-effort: the database is the
        // record of truth, and a Redis failure here changes nothing.
        if (record.getRequestFingerprint() != null) {
            String value = resultTransactionId + ":" + (toAccountId == null ? "" : toAccountId);
            redisClient.set(redisKey(record.getUserId(), record.getIdempotencyKey(),
                    record.getRequestFingerprint()), value, REDIS_TTL);
        }
    }


    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void release(String recordId) {
        idempotencyRecordRepository.deleteById(recordId);
    }


    @Scheduled(fixedDelay = 3_600_000)
    @Transactional
    public void evictExpiredRecords() {
        idempotencyRecordRepository.deleteByExpiresAtBefore(Instant.now());
    }

    private String redisKey(String userId, String idempotencyKey, String fingerprint) {
        return REDIS_KEY_PREFIX + userId + ":" + idempotencyKey + ":" + fingerprint;
    }

    /** Builds the COMPLETED record a cached Redis value describes, or null if the value is corrupt. */
    private IdempotencyRecord parseCachedResult(String userId, String idempotencyKey,
                                                String fingerprint, String value) {
        String[] parts = value.split(":", -1);
        if (parts.length != 2 || parts[0].isBlank()) {
            return null;
        }
        IdempotencyRecord record = new IdempotencyRecord(userId, idempotencyKey, fingerprint);
        record.markCompleted(parts[0], parts[1].isBlank() ? null : parts[1]);
        return record;
    }
}
