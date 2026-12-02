package com.example.banking.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.banking.model.ScheduledTransferRun;

public interface ScheduledTransferRunRepository extends JpaRepository<ScheduledTransferRun, String> {

    boolean existsByScheduleIdAndRunDate(String scheduleId, LocalDate runDate);

    List<ScheduledTransferRun> findByScheduleIdOrderByRunDateDesc(String scheduleId);
}
