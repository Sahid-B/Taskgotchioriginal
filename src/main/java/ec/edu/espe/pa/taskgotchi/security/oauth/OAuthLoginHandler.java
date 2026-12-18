package ec.edu.espe.pa.taskgotchi.security.oauth;

import ec.edu.espe.pa.taskgotchi.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;

/**
 * Al volver de Google o GitHub: busca o crea la cuenta y redirige al frontend con un código de
 * un solo uso. La sesión del servidor solo sirvió para el intercambio OAuth y se cierra aquí;
 * a partir de ahora el navegador usa el JWT, como con el login normal.
 */
@Component
public class OAuthLoginHandler implements AuthenticationSuccessHandler, AuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuthLoginHandler.class);

    private final OAuthAccountService accounts;
    private final OAuthLoginCodes codes;
    private final String frontendUrl;

    public OAuthLoginHandler(OAuthAccountService accounts, OAuthLoginCodes codes,
                             @Value("${taskgotchi.oauth.frontend-url}") String frontendUrl) {
        this.accounts = accounts;
        this.codes = codes;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response, Authentication authentication)
            throws IOException {
        String target;
        try {
            OAuth2AuthenticationToken token = (OAuth2AuthenticationToken) authentication;
            OAuthProfile profile = OAuthProfile.from(token.getAuthorizedClientRegistrationId(), token.getPrincipal().getAttributes());
            User user = accounts.signIn(profile);
            log.info("Acceso con {} para el usuario {}", profile.provider(), user.getId());
            target = redirect("oauth_code", codes.issue(user.getId()));
        } catch (RuntimeException ex) {
            log.warn("No se pudo completar el acceso OAuth", ex);
            target = redirect("oauth_error", "No se pudo crear tu cuenta con ese proveedor.");
        }
        endServerSession(request);
        response.sendRedirect(target);
    }

    @Override
    public void onAuthenticationFailure(HttpServletRequest request, HttpServletResponse response, AuthenticationException ex)
            throws IOException {
        log.warn("Acceso OAuth rechazado: {}", ex.getMessage());
        endServerSession(request);
        response.sendRedirect(redirect("oauth_error", "Se canceló o rechazó el inicio de sesión."));
    }

    private String redirect(String parameter, String value) {
        return UriComponentsBuilder.fromUriString(frontendUrl + "/").queryParam(parameter, value).encode().build().toUriString();
    }

    private static void endServerSession(HttpServletRequest request) {
        SecurityContextHolder.clearContext();
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }
}
