package ec.edu.espe.pa.taskgotchi.security.oauth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Para GitHub, el perfil no trae el correo si el usuario lo tiene privado ni dice si está
 * verificado. Este servicio lo pide a /user/emails y guarda el correo principal verificado.
 */
@Component
public class GitHubEmailUserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    static final String VERIFIED_EMAIL = "taskgotchi_verified_email";
    private static final Logger log = LoggerFactory.getLogger(GitHubEmailUserService.class);

    private final OAuth2UserService<OAuth2UserRequest, OAuth2User> delegate = new DefaultOAuth2UserService();
    private final RestClient github = RestClient.create("https://api.github.com");

    @Override
    public OAuth2User loadUser(OAuth2UserRequest request) {
        OAuth2User user = delegate.loadUser(request);
        if (!"github".equals(request.getClientRegistration().getRegistrationId())) {
            return user;
        }
        Map<String, Object> attributes = new HashMap<>(user.getAttributes());
        String email = verifiedEmail(request.getAccessToken().getTokenValue());
        if (email != null) {
            attributes.put(VERIFIED_EMAIL, email);
        }
        Collection<? extends GrantedAuthority> authorities = user.getAuthorities();
        return new DefaultOAuth2User(authorities, attributes, "id");
    }

    private String verifiedEmail(String accessToken) {
        try {
            List<Map<String, Object>> emails = github.get().uri("/user/emails")
                    .header("Authorization", "Bearer " + accessToken)
                    .header("Accept", "application/vnd.github+json")
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() { });
            if (emails == null) {
                return null;
            }
            return emails.stream()
                    .filter(entry -> Boolean.TRUE.equals(entry.get("verified")))
                    .sorted((a, b) -> Boolean.compare(Boolean.TRUE.equals(b.get("primary")), Boolean.TRUE.equals(a.get("primary"))))
                    .map(entry -> Objects.toString(entry.get("email"), null))
                    .filter(Objects::nonNull)
                    .findFirst()
                    .orElse(null);
        } catch (RestClientException ex) {
            log.warn("No se pudo leer el correo de GitHub: {}", ex.toString());
            return null;
        }
    }
}
