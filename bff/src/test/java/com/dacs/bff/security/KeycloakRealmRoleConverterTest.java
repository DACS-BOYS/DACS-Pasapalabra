package com.dacs.bff.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

class KeycloakRealmRoleConverterTest {

    private KeycloakRealmRoleConverter converter;

    @BeforeEach
    void setUp() {
        converter = new KeycloakRealmRoleConverter();
    }

    @Test
    @DisplayName("Debe retornar lista vacía si el JWT no contiene el claim realm_access")
    void shouldReturnEmptyWhenRealmAccessMissing() {
        Jwt jwt = createJwt(Map.of("sub", "user-123"));

        Collection<GrantedAuthority> authorities = converter.convert(jwt);

        assertThat(authorities).isEmpty();
    }

    @Test
    @DisplayName("Debe retornar lista vacía si realm_access no contiene la clave roles")
    void shouldReturnEmptyWhenRolesMissingInRealmAccess() {
        Map<String, Object> claims = Map.of("realm_access", Map.of("other", "value"));
        Jwt jwt = createJwt(claims);

        Collection<GrantedAuthority> authorities = converter.convert(jwt);

        assertThat(authorities).isEmpty();
    }

    @Test
    @DisplayName("Debe mapear roles con y sin prefijo ROLE_ a SimpleGrantedAuthority en mayúsculas")
    void shouldMapRolesToGrantedAuthoritiesWithPrefix() {
        Map<String, Object> realmAccess = Map.of("roles", List.of("ROLE_USER", "admin", "moderator"));
        Map<String, Object> claims = Map.of("realm_access", realmAccess);
        Jwt jwt = createJwt(claims);

        Collection<GrantedAuthority> authorities = converter.convert(jwt);

        List<String> authorityNames = authorities.stream()
                .map(GrantedAuthority::getAuthority)
                .toList();

        assertThat(authorityNames).containsExactlyInAnyOrder("ROLE_USER", "ROLE_ADMIN", "ROLE_MODERATOR");
    }

    private Jwt createJwt(Map<String, Object> claims) {
        return new Jwt(
                "token-sample",
                Instant.now(),
                Instant.now().plusSeconds(3600),
                Map.of("alg", "none"),
                claims
        );
    }
}
