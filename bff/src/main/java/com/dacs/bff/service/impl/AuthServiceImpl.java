package com.dacs.bff.service.impl;

import com.dacs.bff.dto.AdminStatusResponse;
import com.dacs.bff.dto.UserProfileResponse;
import com.dacs.bff.service.AuthService;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class AuthServiceImpl implements AuthService {

    @Override
    public UserProfileResponse getUserProfile(Authentication authentication) {
        if (authentication == null) {
            return UserProfileResponse.builder()
                    .username("anonymous")
                    .roles(Collections.emptyList())
                    .build();
        }

        String username = authentication.getName();
        List<String> roles = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toList());

        if (authentication instanceof JwtAuthenticationToken jwtAuth) {
            Jwt jwt = jwtAuth.getToken();
            String preferredUsername = jwt.getClaimAsString("preferred_username");
            if (preferredUsername != null && !preferredUsername.isBlank()) {
                username = preferredUsername;
            }

            if (roles.isEmpty()) {
                Map<String, Object> realmAccess = jwt.getClaim("realm_access");
                if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> rawRoles) {
                    roles = rawRoles.stream()
                            .filter(Objects::nonNull)
                            .map(Object::toString)
                            .map(r -> r.startsWith("ROLE_") ? r : "ROLE_" + r)
                            .collect(Collectors.toList());
                }
            }
        }

        return UserProfileResponse.builder()
                .username(username)
                .roles(roles)
                .build();
    }

    @Override
    public AdminStatusResponse getAdminStatus() {
        return AdminStatusResponse.builder()
                .status("ACTIVE")
                .message("Acceso de administrador concedido")
                .timestamp(LocalDateTime.now())
                .build();
    }
}
