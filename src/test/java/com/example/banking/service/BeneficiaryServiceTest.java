package com.example.banking.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.banking.dto.BeneficiaryResponse;
import com.example.banking.exception.InvalidRequestException;
import com.example.banking.model.Beneficiary;
import com.example.banking.repository.BeneficiaryRepository;

@ExtendWith(MockitoExtension.class)
class BeneficiaryServiceTest {

    @Mock
    private BeneficiaryRepository beneficiaryRepository;

    private BeneficiaryService beneficiaryService;

    @BeforeEach
    void setUp() {
        beneficiaryService = new BeneficiaryService(beneficiaryRepository);
    }

    private Beneficiary beneficiary(String accountNumber, String ifsc) {
        return new Beneficiary("user-1", "Emergency", "Ankit Pasvan", "INR", "India",
                accountNumber, ifsc, "State Bank", null);
    }

    @Test
    void verify_validIfsc_marksVerifiedWithTimestamp() {
        Beneficiary b = beneficiary("123456789012", "SBIN0123456");
        when(beneficiaryRepository.findByIdAndUserId("b-1", "user-1")).thenReturn(Optional.of(b));
        when(beneficiaryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        BeneficiaryResponse response = beneficiaryService.verify("user-1", "b-1");

        assertTrue(response.verified());
        assertNotNull(response.verifiedAt());
    }

    @Test
    void verify_accountNumberOnly_marksVerifiedWithTimestamp() {
        // No IFSC, but a 9+ digit account number passes the format check.
        Beneficiary b = beneficiary("123456789012", null);
        when(beneficiaryRepository.findByIdAndUserId("b-1", "user-1")).thenReturn(Optional.of(b));
        when(beneficiaryRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        BeneficiaryResponse response = beneficiaryService.verify("user-1", "b-1");

        assertTrue(response.verified());
        assertNotNull(response.verifiedAt());
    }

    @Test
    void verify_shortAccountNumberAndNoIfsc_throws400() {
        Beneficiary b = beneficiary("12345", null);
        when(beneficiaryRepository.findByIdAndUserId("b-1", "user-1")).thenReturn(Optional.of(b));

        assertThrows(InvalidRequestException.class, () -> beneficiaryService.verify("user-1", "b-1"));
        assertEquals(false, b.isVerified());
    }
}
