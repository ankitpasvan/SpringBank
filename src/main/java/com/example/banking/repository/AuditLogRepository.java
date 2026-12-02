package com.example.banking.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.example.banking.model.AuditLog;

public interface AuditLogRepository extends JpaRepository<AuditLog, String> {

    Page<AuditLog> findByAccountId(String accountId, Pageable pageable);
}
