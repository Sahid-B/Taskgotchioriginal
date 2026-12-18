package ec.edu.espe.pa.taskgotchi.security.oauth;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Códigos de un solo uso para terminar el acceso con Google o GitHub. Al volver del proveedor
 * el navegador recibe solo este código, que caduca en dos minutos; el JWT se pide después por
 * POST, así nunca queda en la barra de direcciones ni en el historial.
 */
@Component
public class OAuthLoginCodes {

    private static final Duration TTL = Duration.ofMinutes(2);
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    private record Pending(Long userId, Instant expiresAt) { }

    public String issue(Long userId) {
        Instant now = Instant.now();
        pending.values().removeIf(entry -> entry.expiresAt().isBefore(now));
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        pending.put(code, new Pending(userId, now.plus(TTL)));
        return code;
    }

    public Optional<Long> consume(String code) {
        if (code == null) {
            return Optional.empty();
        }
        Pending entry = pending.remove(code);
        return entry == null || entry.expiresAt().isBefore(Instant.now()) ? Optional.empty() : Optional.of(entry.userId());
    }
}
