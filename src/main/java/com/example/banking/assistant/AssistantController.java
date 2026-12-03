package com.example.banking.assistant;

import java.security.Principal;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

/**
 * The assistant chat endpoint. JWT required (the security chain's default);
 * {@code principal.getName()} is the user id, exactly like the statement
 * endpoints. The assistant only reads the caller's own data and never moves
 * money - a transfer draft is returned for the user to review and confirm
 * on the Transfer page.
 */
@RestController
@RequestMapping("/api/assistant")
public class AssistantController {

    private final AssistantService assistantService;

    public AssistantController(AssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @PostMapping("/chat")
    public ResponseEntity<AssistantResponse> chat(Principal principal,
                                                  @Valid @RequestBody AssistantRequest request) {
        return ResponseEntity.ok(assistantService.chat(principal.getName(), request.message()));
    }
}
