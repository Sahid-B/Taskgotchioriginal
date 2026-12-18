package ec.edu.espe.pa.taskgotchi.config;

import ec.edu.espe.pa.taskgotchi.security.AuthRateLimitFilter;
import ec.edu.espe.pa.taskgotchi.security.JsonSecurityErrorHandler;
import jakarta.servlet.DispatcherType;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.web.filter.CorsFilter;
import ec.edu.espe.pa.taskgotchi.security.JwtAuthenticationFilter;
import ec.edu.espe.pa.taskgotchi.security.JwtService;
import ec.edu.espe.pa.taskgotchi.security.oauth.GitHubEmailUserService;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthClientRegistrations;
import ec.edu.espe.pa.taskgotchi.security.oauth.OAuthLoginHandler;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Bloqueo de accesos: toda la API exige un JWT válido salvo registro, login,
 * documentación y la consola H2 de desarrollo. Sin token (o con uno inválido o
 * expirado) la respuesta es 401 en formato ApiError. También permite entrar con Google o GitHub.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /** El limitador corre dentro de la cadena de seguridad; se evita registrarlo además como filtro de servlet. */
    @Bean
    public FilterRegistrationBean<AuthRateLimitFilter> authRateLimitFilterRegistration(AuthRateLimitFilter filter) {
        FilterRegistrationBean<AuthRateLimitFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService,
                                                   JsonSecurityErrorHandler errorHandler,
                                                   AuthRateLimitFilter authRateLimitFilter,
                                                   ObjectProvider<OAuthClientRegistrations> oauthRegistrations,
                                                   ObjectProvider<GitHubEmailUserService> oauthUserService,
                                                   ObjectProvider<OAuthLoginHandler> oauthHandler) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(Customizer.withDefaults())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .headers(headers -> headers
                .frameOptions(HeadersConfigurer.FrameOptionsConfig::sameOrigin)
                .contentTypeOptions(Customizer.withDefaults())
                .referrerPolicy(referrer -> referrer.policy(
                    org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
            .authorizeHttpRequests(auth -> auth
                // Los endpoints que devuelven CompletableFuture retoman la petición en un despacho interno
                // (ASYNC) que ya pasó por el control de acceso al entrar; el cliente no puede provocarlo.
                .dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/api/v1/auth/**").permitAll()
                .requestMatchers("/oauth2/**", "/login/oauth2/**").permitAll()
                .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**").permitAll()
                .requestMatchers("/h2-console/**").permitAll()
                .requestMatchers("/error").permitAll()
                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint(errorHandler)
                .accessDeniedHandler(errorHandler))
            // Después de CORS para que el 429 llegue legible al navegador.
            .addFilterAfter(authRateLimitFilter, CorsFilter.class)
            .addFilterBefore(new JwtAuthenticationFilter(jwtService), UsernamePasswordAuthenticationFilter.class);

        // Acceso con Google y GitHub. La sesión del servidor solo guarda el "state" del intercambio
        // OAuth y se cierra al terminar (ver OAuthLoginHandler). En pruebas de controladores no existe.
        OAuthClientRegistrations registrations = oauthRegistrations.getIfAvailable();
        OAuthLoginHandler handler = oauthHandler.getIfAvailable();
        if (registrations != null && handler != null) {
            http.oauth2Login(oauth -> oauth
                    .clientRegistrationRepository(registrations)
                    .userInfoEndpoint(userInfo -> oauthUserService.ifAvailable(userInfo::userService))
                    .successHandler(handler)
                    .failureHandler(handler));
        }

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
