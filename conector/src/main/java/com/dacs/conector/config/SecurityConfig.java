package com.dacs.conector.config;

import java.io.IOException;
import java.util.Collection;
import java.util.Collections;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import jakarta.servlet.http.HttpServletResponse;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

	@Bean
	public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
		http
				.csrf(csrf -> csrf.disable())
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.authorizeHttpRequests(auth -> auth
						.requestMatchers("/metrics/**", "/api/trivia/**", "/api/trivia", "/api/hash/**",
								"/api/palabra/**")
						.permitAll()
						.requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
						.anyRequest().authenticated())
				.oauth2ResourceServer(oauth2 -> oauth2
						.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
						.authenticationEntryPoint((request, response, ex) -> writeJson(response, 401,
								"Token de Keycloak requerido o invalido"))
						.accessDeniedHandler((request, response, ex) -> writeJson(response, 403,
								"No tiene el rol necesario")));
		return http.build();
	}

	@Bean
	public JwtAuthenticationConverter jwtAuthenticationConverter() {
		JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
		converter.setJwtGrantedAuthoritiesConverter(this::extractRolesFromKeycloak);
		converter.setPrincipalClaimName("preferred_username");
		return converter;
	}

	@SuppressWarnings("unchecked")
	private Collection<GrantedAuthority> extractRolesFromKeycloak(Jwt jwt) {
		if (!jwt.hasClaim("realm_access")) {
			return Collections.emptyList();
		}
		Object realmAccessClaim = jwt.getClaim("realm_access");
		if (!(realmAccessClaim instanceof Map)) {
			return Collections.emptyList();
		}
		Map<String, Object> realmAccess = (Map<String, Object>) realmAccessClaim;
		Object rolesClaim = realmAccess.get("roles");
		if (!(rolesClaim instanceof Collection)) {
			return Collections.emptyList();
		}
		Collection<String> roles = (Collection<String>) rolesClaim;
		return roles.stream()
				.map(role -> new SimpleGrantedAuthority("ROLE_" + role))
				.collect(Collectors.toList());
	}

	private void writeJson(HttpServletResponse response, int status, String description) throws IOException {
		response.setStatus(status);
		response.setContentType("application/json");
		response.getWriter().write(
				"{\"status\":" + status
						+ ",\"code\":\"conector_" + status
						+ "\",\"description\":\"" + description
						+ "\",\"message\":\"" + description + "\"}");
	}
}
