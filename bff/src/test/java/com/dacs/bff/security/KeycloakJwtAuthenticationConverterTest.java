package com.dacs.bff.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class KeycloakJwtAuthenticationConverterTest {

    private KeycloakJwtAuthenticationConverter converter;

    @BeforeEach
    void setUp() {
        converter = new KeycloakJwtAuthenticationConverter();
    }

    @Test
    @DisplayName("Debe extraer el username de preferred_username y mapear los roles del realm")
    void shouldExtractPreferredUsernameAndRoles() {
        Map<String, Object> claims = Map.of(
                "preferred_username", "jugador1",
                "sub", "uuid-1234",
                "realm_access", Map.of("roles", List.of("ROLE_USER"))
        );
        Jwt jwt = new Jwt("token", Instant.now(), Instant.now().plusSeconds(3600), Map.of("alg", "none"), claims);

        AbstractAuthenticationToken auth = converter.convert(jwt);

        assertThat(auth).isNotNull();
        assertThat(auth.getName()).isEqualTo("jugador1");
        assertThat(auth.getAuthorities().stream().map(GrantedAuthority::getAuthority))
                .containsExactly("ROLE_USER");
    }

    @Test
    @DisplayName("Debe usar 'sub' como principal fallback si preferred_username no está presente")
    void shouldUseSubWhenPreferredUsernameMissing() {
        Map<String, Object> claims = Map.of(
                "sub", "uuid-5678",
                "realm_access", Map.of("roles", List.of("ROLE_ADMIN"))
        );
        Jwt jwt = new Jwt("token", Instant.now(), Instant.now().plusSeconds(3600), Map.of("alg", "none"), claims);

        AbstractAuthenticationToken auth = converter.convert(jwt);

        assertThat(auth).isNotNull();
        assertThat(auth.getName()).isEqualTo("uuid-5678");
        assertThat(auth.getAuthorities().stream().map(GrantedAuthority::getAuthority))
                .containsExactly("ROLE_ADMIN");
    }
}
