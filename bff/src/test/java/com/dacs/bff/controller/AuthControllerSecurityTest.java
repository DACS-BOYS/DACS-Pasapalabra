package com.dacs.bff.controller;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerSecurityTest {

        @Autowired
        private MockMvc mockMvc;

        @MockBean
        private JwtDecoder jwtDecoder;

        @Test
        @DisplayName("Petición sin token a /bff/api/auth/me retorna 401 Unauthorized")
        void shouldReturnUnauthorizedWhenNoTokenOnAuthMe() throws Exception {
                mockMvc.perform(get("/bff/api/auth/me")
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Petición con JWT válido a /bff/api/auth/me retorna 200 OK con datos de usuario")
        void shouldReturnOkWithUserProfileWhenValidJwt() throws Exception {
                mockMvc.perform(get("/bff/api/auth/me")
                                .with(jwt()
                                                .jwt(jwt -> jwt
                                                                .claim("preferred_username", "jugador1")
                                                                .claim("realm_access",
                                                                                Map.of("roles", List.of("ROLE_USER"))))
                                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.username").value("jugador1"))
                                .andExpect(jsonPath("$.roles[0]").value("ROLE_USER"));
        }

        @Test
        @DisplayName("Petición con JWT con rol ROLE_USER a /bff/api/admin/status retorna 403 Forbidden")
        void shouldReturnForbiddenWhenRoleUserAccessesAdminStatus() throws Exception {
                mockMvc.perform(get("/bff/api/admin/status")
                                .with(jwt()
                                                .jwt(jwt -> jwt.claim("preferred_username", "jugador1"))
                                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isForbidden());
        }

        @Test
        @DisplayName("Petición con JWT con rol ROLE_ADMIN a /bff/api/admin/status retorna 200 OK")
        void shouldReturnOkWhenRoleAdminAccessesAdminStatus() throws Exception {
                mockMvc.perform(get("/bff/api/admin/status")
                                .with(jwt()
                                                .jwt(jwt -> jwt.claim("preferred_username", "admin1"))
                                                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("ACTIVE"))
                                .andExpect(jsonPath("$.message").value("Acceso de administrador concedido"));
        }

        @Test
        @DisplayName("Petición sin token a /bff/api/admin/status retorna 401 Unauthorized")
        void shouldReturnUnauthorizedWhenNoTokenOnAdminStatus() throws Exception {
                mockMvc.perform(get("/bff/api/admin/status")
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Petición con Bearer token decodificado por JwtDecoder y convertido por KeycloakJwtAuthenticationConverter")
        void shouldAuthenticateViaBearerHeaderAndJwtDecoder() throws Exception {
                Jwt jwt = new Jwt(
                                "token-bearer-test",
                                Instant.now(),
                                Instant.now().plusSeconds(3600),
                                Map.of("alg", "none"),
                                Map.of(
                                                "preferred_username", "administrador",
                                                "realm_access", Map.of("roles", List.of("ROLE_ADMIN"))));
                when(jwtDecoder.decode("token-bearer-test")).thenReturn(jwt);

                mockMvc.perform(get("/bff/api/admin/status")
                                .header("Authorization", "Bearer token-bearer-test")
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.status").value("ACTIVE"));
        }

        @Test
        @DisplayName("Petición sin token a /auth/me (ruta Nginx reescrita /api/auth/me -> /bff/auth/me) retorna 401 Unauthorized")
        void shouldReturnUnauthorizedWhenNoTokenOnRewrittenAuthMe() throws Exception {
                mockMvc.perform(get("/auth/me")
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isUnauthorized());
        }

        @Test
        @DisplayName("Petición con JWT válido a /auth/me retorna 200 OK")
        void shouldReturnOkWhenValidJwtOnRewrittenAuthMe() throws Exception {
                mockMvc.perform(get("/auth/me")
                                .with(jwt()
                                                .jwt(jwt -> jwt
                                                                .claim("preferred_username", "jugador1@pasapalabra.bet")
                                                                .claim("realm_access",
                                                                                Map.of("roles", List.of("ROLE_USER"))))
                                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.username").value("jugador1@pasapalabra.bet"))
                                .andExpect(jsonPath("$.roles[0]").value("ROLE_USER"));
        }

        @Test
        @DisplayName("Petición con ROLE_USER a /admin/status (ruta Nginx reescrita) retorna 403 Forbidden")
        void shouldReturnForbiddenWhenRoleUserAccessesRewrittenAdminStatus() throws Exception {
                mockMvc.perform(get("/admin/status")
                                .with(jwt()
                                                .jwt(jwt -> jwt.claim("preferred_username", "jugador1@pasapalabra.bet"))
                                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isForbidden());
        }

        @Test
        @DisplayName("Petición a ruta inexistente autenticada retorna 404 Not Found y no 500")
        void shouldReturn404WhenRouteDoesNotExist() throws Exception {
                mockMvc.perform(get("/ruta-inexistente-e2e")
                                .with(jwt()
                                                .jwt(jwt -> jwt.claim("preferred_username", "jugador1@pasapalabra.bet"))
                                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                                .accept(MediaType.APPLICATION_JSON))
                                .andExpect(status().isNotFound())
                                .andExpect(jsonPath("$.status").value(404))
                                .andExpect(jsonPath("$.error").value("Not Found"));
        }
}
