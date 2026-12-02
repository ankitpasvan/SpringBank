package com.example.banking.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.banking.model.ScheduledTransfer;

public interface ScheduledTransferRepository extends JpaRepository<ScheduledTransfer, String> {

    List<ScheduledTransfer> findByUserIdOrderByCreatedAtDesc(String userId);

    Optional<ScheduledTransfer> findByIdAndUserId(String id, String userId);

    /** Everything the daily scheduler has to execute today (or is overdue). */
    List<ScheduledTransfer> findByActiveTrueAndNextRunDateLessThanEqual(LocalDate date);
}
