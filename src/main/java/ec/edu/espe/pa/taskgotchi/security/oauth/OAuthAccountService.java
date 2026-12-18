package ec.edu.espe.pa.taskgotchi.security.oauth;

import ec.edu.espe.pa.taskgotchi.entity.OAuthIdentity;
import ec.edu.espe.pa.taskgotchi.entity.User;
import ec.edu.espe.pa.taskgotchi.repository.OAuthIdentityRepository;
import ec.edu.espe.pa.taskgotchi.repository.UserRepository;
import ec.edu.espe.pa.taskgotchi.service.AccountProvisioner;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.Locale;
import java.util.UUID;

/**
 * Busca o crea la cuenta de Taskgotchi de quien entra con Google o GitHub.
 * Solo se une a una cuenta existente por correo si el proveedor confirma que el correo es suyo;
 * si no, cualquiera podría entrar a una cuenta ajena creando un perfil externo con ese correo.
 */
@Service
@RequiredArgsConstructor
public class OAuthAccountService {

    private static final int MIN_USERNAME = 3;
    private static final int MAX_USERNAME = 50;

    private final OAuthIdentityRepository identityRepository;
    private final UserRepository userRepository;
    private final AccountProvisioner accountProvisioner;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public User signIn(OAuthProfile profile) {
        if (profile.subject() == null || profile.subject().isBlank()) {
            throw new IllegalArgumentException("El proveedor no devolvió un identificador de cuenta");
        }
        return identityRepository.findByProviderAndSubject(profile.provider(), profile.subject())
                .map(OAuthIdentity::getUser)
                .orElseGet(() -> link(profile));
    }

    private User link(OAuthProfile profile) {
        String email = profile.emailVerified() && profile.email() != null ? profile.email().trim().toLowerCase(Locale.ROOT) : null;
        User user = (email == null ? null : userRepository.findByEmail(email).orElse(null));
        if (user == null) {
            String accountEmail = email != null ? email : profile.provider() + "-" + profile.subject() + "@oauth.taskgotchi.local";
            // Sin contraseña utilizable: esta cuenta entra solo con su proveedor.
            user = accountProvisioner.createWithPet(uniqueUsername(profile.preferredUsername()), accountEmail,
                    passwordEncoder.encode(UUID.randomUUID().toString()), null);
        }
        identityRepository.save(OAuthIdentity.builder()
                .user(user).provider(profile.provider()).subject(profile.subject()).build());
        return user;
    }

    private String uniqueUsername(String wanted) {
        String base = Normalizer.normalize(wanted == null ? "" : wanted, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("@.*$", "")
                .replaceAll("[^A-Za-z0-9_.-]", "");
        if (base.length() < MIN_USERNAME) {
            base = (base + "jugador").substring(0, Math.max(MIN_USERNAME, base.length()));
            base = base.length() < MIN_USERNAME ? "jugador" : base;
        }
        base = base.substring(0, Math.min(base.length(), MAX_USERNAME - 5));
        String candidate = base;
        for (int n = 2; userRepository.existsByUsername(candidate); n++) {
            candidate = base + n;
        }
        return candidate;
    }
}
