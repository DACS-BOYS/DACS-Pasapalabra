package com.dacs.bff.controller;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PreAuthorizeExceptionHandlerTest.TestPreAuthorizeController.class)
class PreAuthorizeExceptionHandlerTest {

    @Autowired
    private MockMvc mockMvc;

    @RestController
    @RequestMapping("/api/test")
    static class TestPreAuthorizeController {

        @GetMapping("/admin-only")
        @PreAuthorize("hasRole('ADMIN')")
        public Map<String, String> adminOnly() {
            return Map.of("status", "OK");
        }
    }

    @Test
    @DisplayName("Ruta /api/** protegida por @PreAuthorize retorna 403 Forbidden (y no 500) cuando accede ROLE_USER")
    void shouldReturn403WhenPreAuthorizeDeniesRoleUser() throws Exception {
        mockMvc.perform(get("/api/test/admin-only")
                        .with(jwt()
                                .jwt(jwt -> jwt.claim("preferred_username", "jugador1"))
                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    @DisplayName("Ruta /api/** protegida por @PreAuthorize retorna 200 OK cuando accede ROLE_ADMIN")
    void shouldReturn200WhenPreAuthorizeAllowsRoleAdmin() throws Exception {
        mockMvc.perform(get("/api/test/admin-only")
                        .with(jwt()
                                .jwt(jwt -> jwt.claim("preferred_username", "admin1"))
                                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"));
    }
}
