package ec.edu.espe.pa.taskgotchi.security.oauth;

import java.util.Map;

/** Datos mínimos de la cuenta externa, iguales para Google y GitHub. */
public record OAuthProfile(String provider, String subject, String email, boolean emailVerified, String preferredUsername) {

    public static OAuthProfile from(String provider, Map<String, Object> attributes) {
        return switch (provider) {
            case "google" -> new OAuthProfile(provider, text(attributes.get("sub")), text(attributes.get("email")),
                    Boolean.TRUE.equals(attributes.get("email_verified")) || "true".equals(text(attributes.get("email_verified"))),
                    firstNonBlank(text(attributes.get("given_name")), text(attributes.get("name")), text(attributes.get("email"))));
            case "github" -> new OAuthProfile(provider, text(attributes.get("id")),
                    text(attributes.get(GitHubEmailUserService.VERIFIED_EMAIL)),
                    attributes.get(GitHubEmailUserService.VERIFIED_EMAIL) != null,
                    firstNonBlank(text(attributes.get("login")), text(attributes.get("name"))));
            default -> throw new IllegalArgumentException("Proveedor OAuth no soportado: " + provider);
        };
    }

    private static String text(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return "jugador";
    }
}
