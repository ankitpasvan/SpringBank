package com.example.banking.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.example.banking.dto.RegisterRequest;
import com.example.banking.dto.UserResponse;
import com.example.banking.exception.DuplicateEmailException;
import com.example.banking.exception.GlobalExceptionHandler;
import com.example.banking.exception.InvalidCredentialsException;
import com.example.banking.exception.InvalidTokenException;
import com.example.banking.security.JwtService;
import com.example.banking.service.LoginRateLimiter;
import com.example.banking.service.TokenService;
import com.example.banking.service.UserService;


@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    private static final String REGISTER_URL = "/api/auth/register";
    private static final String LOGIN_URL = "/api/auth/login";
    private static final String REFRESH_URL = "/api/auth/refresh";
    private static final String LOGOUT_URL = "/api/auth/logout";

    @Mock
    private UserService userService;

    @Mock
    private JwtService jwtService;

    @Mock
    private TokenService tokenService;

    @Mock
    private LoginRateLimiter loginRateLimiter;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new AuthController(userService, jwtService, tokenService, loginRateLimiter))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    // ---------- /register (unchanged behaviour, still fully covered) ----------

    @Test
    void register_validRequest_returns201_withoutPassword() throws Exception {
        when(userService.register(any(RegisterRequest.class)))
                .thenReturn(new UserResponse("1", "Ankit", "ankit@example.com", Instant.now()));

        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"Ankit","email":"ankit@example.com","password":"SecurePassword123"}
                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("1"))
                .andExpect(jsonPath("$.name").value("Ankit"))
                .andExpect(jsonPath("$.email").value("ankit@example.com"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist())
                .andExpect(content().string(not(containsString("SecurePassword123"))));
    }

    @Test
    void register_duplicateEmail_returns409() throws Exception {
        when(userService.register(any(RegisterRequest.class)))
                .thenThrow(new DuplicateEmailException("ankit@example.com"));

        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"Ankit","email":"ankit@example.com","password":"SecurePassword123"}
                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.message").value(containsString("already exists")));
    }

    @Test
    void register_invalidEmail_returns400() throws Exception {
        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"Ankit","email":"not-an-email","password":"SecurePassword123"}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").exists());

        verifyNoInteractions(userService);
    }

    @Test
    void register_missingFields_returns400_withAllFieldErrors() throws Exception {
        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());

        verifyNoInteractions(userService);
    }

    @Test
    void register_weakPassword_returns400() throws Exception {
        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"Ankit","email":"ankit@example.com","password":"short"}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").exists());

        verifyNoInteractions(userService);
    }

    @Test
    void register_malformedJson_returns400() throws Exception {
        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("{ this is not json"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(userService);
    }

    @Test
    void register_unexpectedError_returns500_withoutLeakingDetails() throws Exception {
        when(userService.register(any(RegisterRequest.class)))
                .thenThrow(new RuntimeException("secret internal detail"));

        mockMvc.perform(post(REGISTER_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"Ankit","email":"ankit@example.com","password":"SecurePassword123"}
                """))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("An unexpected error occurred"))
                .andExpect(content().string(not(containsString("secret internal detail"))));
    }

    // ---------- /login ----------

    @Test
    void login_validCredentials_returns200_withTokenAndUser() throws Exception {
        when(userService.verifyCredentials("ankit@example.com", "SecurePassword123"))
                .thenReturn(new UserResponse("1", "Ankit", "ankit@example.com", Instant.now()));
        when(jwtService.generateToken("1", "ankit@example.com")).thenReturn("fake.jwt.token");
        when(tokenService.createRefreshToken("1")).thenReturn("fake.refresh.token");

        mockMvc.perform(post(LOGIN_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"ankit@example.com","password":"SecurePassword123"}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("fake.jwt.token"))
                .andExpect(jsonPath("$.refreshToken").value("fake.refresh.token"))
                .andExpect(jsonPath("$.user.id").value("1"))
                .andExpect(jsonPath("$.user.name").value("Ankit"))
                .andExpect(jsonPath("$.user.email").value("ankit@example.com"))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andExpect(content().string(not(containsString("SecurePassword123"))));
    }

    @Test
    void login_wrongPassword_returns401_withGenericMessage() throws Exception {
        when(userService.verifyCredentials(anyString(), anyString()))
                .thenThrow(new InvalidCredentialsException());

        mockMvc.perform(post(LOGIN_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"ankit@example.com","password":"WrongPassword999"}
                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        verifyNoInteractions(jwtService);
    }

    @Test
    void login_unknownEmail_returns401_withTheExactSameMessageAsWrongPassword() throws Exception {
        // Proves the endpoint does not leak whether an email is registered: both failure
        // cases must produce byte-for-byte the same response body shape and message.
        when(userService.verifyCredentials(anyString(), anyString()))
                .thenThrow(new InvalidCredentialsException());

        mockMvc.perform(post(LOGIN_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"ghost@example.com","password":"SecurePassword123"}
                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));

        verifyNoInteractions(jwtService);
    }

    @Test
    void login_missingEmail_returns400() throws Exception {
        mockMvc.perform(post(LOGIN_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"password":"SecurePassword123"}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").exists());

        verifyNoInteractions(userService, jwtService);
    }

    @Test
    void login_missingPassword_returns400() throws Exception {
        mockMvc.perform(post(LOGIN_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"email":"ankit@example.com"}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.password").exists());

        verifyNoInteractions(userService, jwtService);
    }

    @Test
    void login_malformedJson_returns400() throws Exception {
        mockMvc.perform(post(LOGIN_URL).contentType(MediaType.APPLICATION_JSON).content("{ not json"))
                .andExpect(status().isBadRequest());

        verifyNoInteractions(userService, jwtService);
    }

    // ---------- /refresh (Phase 1) ----------

    @Test
    void refresh_validToken_returns200_withNewTokens() throws Exception {
        when(tokenService.rotateRefreshToken("old.refresh.token"))
                .thenReturn(new TokenService.RotationResult("1", "new.refresh.token"));
        when(userService.getProfile("1"))
                .thenReturn(new UserResponse("1", "Ankit", "ankit@example.com", Instant.now()));
        when(jwtService.generateToken("1", "ankit@example.com")).thenReturn("new.access.token");

        mockMvc.perform(post(REFRESH_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"refreshToken":"old.refresh.token"}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value("new.access.token"))
                .andExpect(jsonPath("$.refreshToken").value("new.refresh.token"))
                .andExpect(jsonPath("$.user.id").value("1"));
    }

    @Test
    void refresh_revokedToken_returns401() throws Exception {
        when(tokenService.rotateRefreshToken("old.refresh.token"))
                .thenThrow(new InvalidTokenException("Refresh token has been revoked"));

        mockMvc.perform(post(REFRESH_URL).contentType(MediaType.APPLICATION_JSON).content("""
                {"refreshToken":"old.refresh.token"}
                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Refresh token has been revoked"));

        verifyNoInteractions(jwtService);
    }

    @Test
    void refresh_missingToken_returns400() throws Exception {
        mockMvc.perform(post(REFRESH_URL).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.refreshToken").exists());

        verifyNoInteractions(tokenService, jwtService);
    }

    // ---------- /logout (Phase 1) ----------

    @Test
    void logout_returns204_andRevokesAccessToken() throws Exception {
        Instant expiry = Instant.now().plusSeconds(3600);
        when(jwtService.extractJti("access.token.here")).thenReturn("jti-1");
        when(jwtService.extractExpiration("access.token.here")).thenReturn(expiry);

        mockMvc.perform(post(LOGOUT_URL).header("Authorization", "Bearer access.token.here"))
                .andExpect(status().isNoContent());

        verify(tokenService).revokeAccessToken(eq("jti-1"), eq(expiry));
    }

    @Test
    void logout_withRefreshToken_alsoRevokesIt() throws Exception {
        when(jwtService.extractJti("access.token.here")).thenReturn("jti-1");
        when(jwtService.extractExpiration("access.token.here")).thenReturn(Instant.now().plusSeconds(3600));

        mockMvc.perform(post(LOGOUT_URL).header("Authorization", "Bearer access.token.here")
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"refreshToken":"old.refresh.token"}
                                """))
                .andExpect(status().isNoContent());

        verify(tokenService).revokeRefreshToken("old.refresh.token");
    }
}
