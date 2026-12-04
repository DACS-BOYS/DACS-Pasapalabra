package com.dacs.bff.client.config;

import feign.RequestTemplate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import static org.assertj.core.api.Assertions.assertThat;

class FeignClientConfigTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void forwardsAuthenticatedJwtAsBearerAuthorizationHeader() {
        Jwt jwt = Jwt.withTokenValue("signed.jwt.token")
                .header("alg", "none")
                .subject("player-subject")
                .build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
        RequestTemplate template = new RequestTemplate();

        new FeignClientConfig().requestInterceptor().apply(template);

        assertThat(template.headers().get("Authorization")).containsExactly("Bearer signed.jwt.token");
    }
}
