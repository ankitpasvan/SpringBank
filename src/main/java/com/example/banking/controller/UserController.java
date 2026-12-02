package com.example.banking.controller;

import java.security.Principal;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.example.banking.dto.ChangePasswordRequest;
import com.example.banking.dto.UpdateProfileRequest;
import com.example.banking.dto.UserResponse;
import com.example.banking.exception.InvalidTokenException;
import com.example.banking.security.JwtService;
import com.example.banking.service.TokenService;
import com.example.banking.service.UserService;


@RestController
@RequestMapping("/api/users")
public class UserController {

    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    private final UserService userService;
    private final JwtService jwtService;
    private final TokenService tokenService;

    public UserController(UserService userService, JwtService jwtService, TokenService tokenService) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.tokenService = tokenService;
    }

    @GetMapping("/me")
    public UserResponse getProfile(Principal principal) {
        return userService.getProfile(principal.getName());
    }

    @PutMapping("/me")
    public UserResponse updateProfile(Principal principal,
                                      @Valid @RequestBody UpdateProfileRequest request) {
        return userService.updateProfile(principal.getName(), request.name());
    }

    @PutMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(Principal principal,
                               @Valid @RequestBody ChangePasswordRequest request,
                               HttpServletRequest httpRequest) {
        userService.changePassword(principal.getName(), request.currentPassword(), request.newPassword());

        // The password change already revoked every refresh token; deny the
        // access token used for this request too, so the old session ends now.
        String header = httpRequest.getHeader(AUTHORIZATION_HEADER);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length());
            try {
                tokenService.revokeAccessToken(jwtService.extractJti(token),
                        jwtService.extractExpiration(token));
            } catch (InvalidTokenException ignored) {
                // The filter already validated this token; an unparseable token
                // here is already useless, so there is nothing left to revoke.
            }
        }
    }
}
