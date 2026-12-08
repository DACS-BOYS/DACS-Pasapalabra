package com.dacs.backend.security;

import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Collection;
import java.util.Collections;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Convierte los roles definidos en 'realm_access.roles' del token JWT emitido por Keycloak
 * a instancias de GrantedAuthority con prefijo 'ROLE_' en mayúsculas para Spring Security.
 */
public class KeycloakRealmRoleConverter implements Converter<Jwt, Collection<GrantedAuthority>> {

    private static final String REALM_ACCESS_CLAIM = "realm_access";
    private static final String ROLES_CLAIM = "roles";
    private static final String ROLE_PREFIX = "ROLE_";

    @Override
    public Collection<GrantedAuthority> convert(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaim(REALM_ACCESS_CLAIM);
        if (realmAccess == null || realmAccess.isEmpty()) {
            return Collections.emptyList();
        }

        Object rolesObj = realmAccess.get(ROLES_CLAIM);
        if (!(rolesObj instanceof Collection<?> rolesList)) {
            return Collections.emptyList();
        }

        return rolesList.stream()
                .filter(Objects::nonNull)
                .map(Object::toString)
                .map(String::trim)
                .filter(role -> !role.isEmpty())
                .map(this::toGrantedAuthority)
                .collect(Collectors.toSet());
    }

    private GrantedAuthority toGrantedAuthority(String role) {
        String roleUpper = role.toUpperCase();
        String authority = roleUpper.startsWith(ROLE_PREFIX) ? roleUpper : ROLE_PREFIX + roleUpper;
        return new SimpleGrantedAuthority(authority);
    }
}
