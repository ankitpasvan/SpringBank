package com.example.banking.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.example.banking.dto.LoginRequest;
import com.example.banking.dto.LoginResponse;
import com.example.banking.dto.RefreshRequest;
import com.example.banking.dto.RegisterRequest;
import com.example.banking.dto.UserResponse;
import com.example.banking.exception.InvalidTokenException;
import com.example.banking.security.JwtService;
import com.example.banking.service.LoginRateLimiter;
import com.example.banking.service.TokenService;
import com.example.banking.service.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    private final UserService userService;
    private final JwtService jwtService;
    private final TokenService tokenService;
    private final LoginRateLimiter loginRateLimiter;

    public AuthController(UserService userService, JwtService jwtService,
                          TokenService tokenService, LoginRateLimiter loginRateLimiter) {
        this.userService = userService;
        this.jwtService = jwtService;
        this.tokenService = tokenService;
        this.loginRateLimiter = loginRateLimiter;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return userService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        // The IP check runs first: a blocked address cannot even test passwords.
        loginRateLimiter.checkAllowed(httpRequest.getRemoteAddr());

        UserResponse user = userService.verifyCredentials(request.email(), request.password());
        String token = jwtService.generateToken(user.id(), user.email());
        String refreshToken = tokenService.createRefreshToken(user.id());
        return new LoginResponse(token, refreshToken, user);
    }

    @PostMapping("/refresh")
    public LoginResponse refresh(@Valid @RequestBody RefreshRequest request) {
        TokenService.RotationResult rotation = tokenService.rotateRefreshToken(request.refreshToken());
        UserResponse user = userService.getProfile(rotation.userId());
        String token = jwtService.generateToken(user.id(), user.email());
        return new LoginResponse(token, rotation.newRefreshToken(), user);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest httpRequest,
                       @RequestBody(required = false) RefreshRequest request) {
        // Deny the access token used for this request, so it stops working at once
        // instead of staying valid until its 1-hour expiry.
        String header = httpRequest.getHeader(AUTHORIZATION_HEADER);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length());
            try {
                tokenService.revokeAccessToken(jwtService.extractJti(token),
                        jwtService.extractExpiration(token));
            } catch (InvalidTokenException ignored) {
                // The filter already rejected invalid tokens; an expired token here
                // is already useless, so there is nothing left to revoke.
            }
        }
        // If the client also hands over its refresh token, end that session too.
        if (request != null && request.refreshToken() != null && !request.refreshToken().isBlank()) {
            tokenService.revokeRefreshToken(request.refreshToken());
        }
    }
}
