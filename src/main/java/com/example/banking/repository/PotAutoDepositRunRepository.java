package com.example.banking.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.banking.model.PotAutoDepositRun;

public interface PotAutoDepositRunRepository extends JpaRepository<PotAutoDepositRun, String> {

    boolean existsByPotIdAndRunMonth(String potId, String runMonth);
}
