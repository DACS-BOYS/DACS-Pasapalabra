package com.dacs.bff.client.config;

import feign.RequestTemplate;
import feign.Request;
import feign.Response;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.security.access.AccessDeniedException;
import java.util.Map;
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

    @Test
    void preservesForbiddenFromBackend() {
        Request request = Request.create(Request.HttpMethod.GET, "http://backend/test", Map.of(), null, null, null);
        Response response = Response.builder().status(403).reason("Forbidden").request(request).build();
        assertThat(new FeignClientConfig().errorDecoder(new ObjectMapper()).decode("test", response))
                .isInstanceOf(AccessDeniedException.class);
    }

}
