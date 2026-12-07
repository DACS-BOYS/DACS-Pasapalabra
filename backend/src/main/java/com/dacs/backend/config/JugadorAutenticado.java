package com.dacs.backend.config;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

public final class JugadorAutenticado {
    private JugadorAutenticado() {}

    public static String subject() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (!(auth instanceof JwtAuthenticationToken jwt)
                || jwt.getToken().getSubject() == null || jwt.getToken().getSubject().isBlank()) {
            throw new AccessDeniedException("Se requiere identidad JWT");
        }
        return jwt.getToken().getSubject();
    }

    public static String username() {
        var auth = (JwtAuthenticationToken) SecurityContextHolder.getContext().getAuthentication();
        String nombre = auth.getToken().getClaimAsString("preferred_username");
        return nombre == null || nombre.isBlank() ? null : nombre;
    }

    public static void comprobarPropietario(String propietario) {
        if (propietario == null || !propietario.equals(subject())) {
            throw new AccessDeniedException("La partida no pertenece al usuario");
        }
    }
}
