package com.example.banking.controller;

import java.security.Principal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.example.banking.dto.ActiveRequest;
import com.example.banking.dto.ScheduledTransferRequest;
import com.example.banking.dto.ScheduledTransferResponse;
import com.example.banking.dto.ScheduledTransferRunResponse;
import com.example.banking.service.ScheduledTransferService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/scheduled-transfers")
public class ScheduledTransferController {

    private final ScheduledTransferService scheduledTransferService;

    public ScheduledTransferController(ScheduledTransferService scheduledTransferService) {
        this.scheduledTransferService = scheduledTransferService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ScheduledTransferResponse create(Principal principal,
                                            @Valid @RequestBody ScheduledTransferRequest request) {
        return scheduledTransferService.create(principal.getName(), request);
    }

    @GetMapping
    public List<ScheduledTransferResponse> list(Principal principal) {
        return scheduledTransferService.list(principal.getName());
    }

    @GetMapping("/{id}")
    public ScheduledTransferResponse get(Principal principal, @PathVariable("id") String id) {
        return scheduledTransferService.get(principal.getName(), id);
    }

    @PutMapping("/{id}/active")
    public ScheduledTransferResponse setActive(Principal principal, @PathVariable("id") String id,
                                               @Valid @RequestBody ActiveRequest request) {
        return scheduledTransferService.setActive(principal.getName(), id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(Principal principal, @PathVariable("id") String id) {
        scheduledTransferService.cancel(principal.getName(), id);
    }

    @GetMapping("/{id}/runs")
    public List<ScheduledTransferRunResponse> runs(Principal principal, @PathVariable("id") String id) {
        return scheduledTransferService.listRuns(principal.getName(), id);
    }
}
