package ec.edu.espe.pa.taskgotchi.security.oauth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.stereotype.Component;

import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Registros OAuth de Google y GitHub. Solo se activa el proveedor que tenga Client ID y Secret,
 * así la aplicación arranca aunque aún no se hayan creado las credenciales.
 */
@Component
public class OAuthClientRegistrations implements ClientRegistrationRepository, Iterable<ClientRegistration> {

    private static final String REDIRECT = "/login/oauth2/code/{registrationId}";

    private final Map<String, ClientRegistration> registrations = new LinkedHashMap<>();
    private final String backendUrl;

    public OAuthClientRegistrations(@Value("${taskgotchi.oauth.backend-url}") String backendUrl,
                                    @Value("${taskgotchi.oauth.google.client-id:}") String googleId,
                                    @Value("${taskgotchi.oauth.google.client-secret:}") String googleSecret,
                                    @Value("${taskgotchi.oauth.github.client-id:}") String githubId,
                                    @Value("${taskgotchi.oauth.github.client-secret:}") String githubSecret) {
        this.backendUrl = backendUrl.replaceAll("/+$", "");
        if (configured(googleId, googleSecret)) {
            registrations.put("google", CommonOAuth2Provider.GOOGLE.getBuilder("google")
                    .clientId(googleId.trim()).clientSecret(googleSecret.trim())
                    .redirectUri(this.backendUrl + REDIRECT)
                    .build());
        }
        if (configured(githubId, githubSecret)) {
            registrations.put("github", CommonOAuth2Provider.GITHUB.getBuilder("github")
                    .clientId(githubId.trim()).clientSecret(githubSecret.trim())
                    .redirectUri(this.backendUrl + REDIRECT)
                    // user:email permite leer el correo aunque el usuario lo tenga como privado.
                    .scope("read:user", "user:email")
                    .build());
        }
    }

    private static boolean configured(String id, String secret) {
        return !id.isBlank() && !secret.isBlank();
    }

    @Override
    public ClientRegistration findByRegistrationId(String registrationId) {
        return registrations.get(registrationId);
    }

    @Override
    public Iterator<ClientRegistration> iterator() {
        return registrations.values().iterator();
    }

    public List<OAuthProvider> providers() {
        return List.of(provider("google", "Google"), provider("github", "GitHub"));
    }

    private OAuthProvider provider(String id, String name) {
        boolean enabled = registrations.containsKey(id);
        return new OAuthProvider(id, name, enabled, enabled ? backendUrl + "/oauth2/authorization/" + id : null);
    }
}
