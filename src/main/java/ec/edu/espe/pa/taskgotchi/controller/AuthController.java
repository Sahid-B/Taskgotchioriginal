package ec.edu.espe.pa.taskgotchi.controller;

import ec.edu.espe.pa.taskgotchi.dto.AuthResponse;
import ec.edu.espe.pa.taskgotchi.dto.LoginRequest;
import ec.edu.espe.pa.taskgotchi.dto.OAuthExchangeRequest;
import ec.edu.espe.pa.taskgotchi.dto.RegisterRequest;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthClientRegistrations;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthProvider;
import ec.edu.espe.pa.taskgotchi.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Autenticación", description = "Endpoints para registro de estudiantes e inicio de sesión")
public class AuthController {

    private final AuthService authService;
    private final OAuthClientRegistrations oauthRegistrations;

    @PostMapping("/register")
    @Operation(summary = "Registrar nuevo usuario", description = "Crea una nueva cuenta de estudiante con su mascota virtual inicial.")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    @Operation(summary = "Iniciar sesión", description = "Autentica al usuario y devuelve un token de acceso placeholder.")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/oauth/providers")
    @Operation(summary = "Proveedores OAuth", description = "Google y GitHub, indicando cuáles tienen credenciales configuradas.")
    public ResponseEntity<List<OAuthProvider>> oauthProviders() {
        return ResponseEntity.ok(oauthRegistrations.providers());
    }

    @PostMapping("/oauth/exchange")
    @Operation(summary = "Completar acceso con Google o GitHub", description = "Canjea el código de un solo uso por un token de acceso.")
    public ResponseEntity<AuthResponse> exchange(@Valid @RequestBody OAuthExchangeRequest request) {
        return ResponseEntity.ok(authService.exchangeOAuthCode(request.code()));
    }
}
