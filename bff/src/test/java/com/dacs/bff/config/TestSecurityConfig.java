package com.dacs.bff.config;

import org.mockito.Mockito;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jwt.JwtDecoder;

/**
 * Configuración de test que provee un bean mock de JwtDecoder para permitir
 * la ejecución 100% hermética y sin dependencias de red hacia Keycloak durante 'mvn clean test'.
 */
@Configuration
public class TestSecurityConfig {

    @Bean
    @ConditionalOnMissingBean
    public JwtDecoder jwtDecoder() {
        return Mockito.mock(JwtDecoder.class);
    }
}
