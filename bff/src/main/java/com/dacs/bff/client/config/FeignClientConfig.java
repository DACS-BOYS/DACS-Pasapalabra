package com.dacs.bff.client.config;

import com.dacs.bff.exception.InvalidDataException;
import com.dacs.bff.exception.ResourceNotFoundException;
import com.dacs.bff.exception.UpstreamServiceException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import feign.RequestInterceptor;
import feign.Response;
import feign.codec.ErrorDecoder;
import org.springframework.context.annotation.Bean;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.access.AccessDeniedException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

public class FeignClientConfig {

    @Bean
    public ErrorDecoder errorDecoder(ObjectMapper objectMapper) {
        return (methodKey, response) -> {
            String message = readMessage(response, objectMapper);
            if (response.status() == 400) {
                return new InvalidDataException(message);
            }
            if (response.status() == 403) {
                return new AccessDeniedException("No tiene permiso para acceder a este recurso");
            }
            if (response.status() == 404) {
                return new ResourceNotFoundException(message);
            }
            if (response.status() >= 500) {
                return new UpstreamServiceException("Error comunicándose con el microservicio interno");
            }
            return new UpstreamServiceException(message);
        };
    }

    @Bean
    public RequestInterceptor requestInterceptor() {
        return template -> {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication instanceof JwtAuthenticationToken jwtAuthentication) {
                Jwt jwt = jwtAuthentication.getToken();
                template.header("Authorization", "Bearer " + jwt.getTokenValue());
                template.header("X-User-Id", jwt.getSubject());
                String username = jwt.getClaimAsString("preferred_username");
                if (username != null) {
                    template.header("X-Username", username);
                }
            }
        };
    }

    private String readMessage(Response response, ObjectMapper objectMapper) {
        if (response.body() == null) {
            return "Error en el microservicio interno";
        }
        try (var reader = response.body().asReader(StandardCharsets.UTF_8)) {
            JsonNode node = objectMapper.readTree(reader);
            JsonNode message = node.get("message");
            if (message != null && message.isTextual()) {
                return message.asText();
            }
        } catch (IOException ignored) {
            // Use the fallback message below.
        }
        return "Error en el microservicio interno";
    }
}
