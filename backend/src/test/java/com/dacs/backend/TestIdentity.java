package com.dacs.backend;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.time.Instant;

public final class TestIdentity {
    private TestIdentity() {}
    public static void set(String subject) {
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "none").subject(subject)
                .claim("preferred_username", "Jugador de prueba").issuedAt(Instant.EPOCH)
                .expiresAt(Instant.parse("2099-01-01T00:00:00Z")).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
    }
}
