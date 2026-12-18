package ec.edu.espe.pa.taskgotchi.security.oauth;

/** Proveedor para el botón de la pantalla de acceso. Sin credenciales, "enabled" es false. */
public record OAuthProvider(String id, String name, boolean enabled, String authorizationUrl) {}
