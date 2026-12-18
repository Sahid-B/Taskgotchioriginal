package ec.edu.espe.pa.taskgotchi.service.impl;

import ec.edu.espe.pa.taskgotchi.dto.AuthResponse;
import ec.edu.espe.pa.taskgotchi.dto.LoginRequest;
import ec.edu.espe.pa.taskgotchi.dto.RegisterRequest;
import ec.edu.espe.pa.taskgotchi.exception.DuplicateResourceException;
import ec.edu.espe.pa.taskgotchi.exception.UnauthorizedException;
import ec.edu.espe.pa.taskgotchi.mapper.UserMapper;
import ec.edu.espe.pa.taskgotchi.entity.User;
import ec.edu.espe.pa.taskgotchi.repository.UserRepository;
import ec.edu.espe.pa.taskgotchi.security.JwtService;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthLoginCodes;
import ec.edu.espe.pa.taskgotchi.service.AccountProvisioner;
import ec.edu.espe.pa.taskgotchi.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final AccountProvisioner accountProvisioner;
    private final OAuthLoginCodes oauthLoginCodes;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw new DuplicateResourceException("El nombre de usuario ya está registrado");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new DuplicateResourceException("El correo electrónico ya está registrado");
        }

        User user = accountProvisioner.createWithPet(request.username(), request.email(),
                passwordEncoder.encode(request.password()), request.avatar());

        String token = jwtService.issueToken(user.getId(), user.getUsername());

        return new AuthResponse(token, userMapper.toResponse(user));
    }

    @Override
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByUsername(request.username())
                .or(() -> userRepository.findByEmail(request.username()))
                .orElseThrow(() -> new UnauthorizedException("Credenciales inválidas"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Credenciales inválidas");
        }

        String token = jwtService.issueToken(user.getId(), user.getUsername());

        return new AuthResponse(token, userMapper.toResponse(user));
    }

    /** Canjea el código de un solo uso que deja el acceso con Google o GitHub por un JWT. */
    @Override
    @Transactional(readOnly = true)
    public AuthResponse exchangeOAuthCode(String code) {
        Long userId = oauthLoginCodes.consume(code)
                .orElseThrow(() -> new UnauthorizedException("El enlace de inicio de sesión caducó. Vuelve a intentarlo."));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("La cuenta ya no existe."));
        return new AuthResponse(jwtService.issueToken(user.getId(), user.getUsername()), userMapper.toResponse(user));
    }
}
