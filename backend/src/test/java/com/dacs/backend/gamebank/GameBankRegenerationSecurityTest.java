package com.dacs.backend.gamebank;

import com.dacs.backend.gamebank.dto.GameBankDto;
import com.dacs.backend.gamebank.service.GameBankService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class GameBankRegenerationSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private GameBankService gameBankService;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    @DisplayName("La regeneración directa del backend requiere autenticación")
    void anonymousRequestIsUnauthorized() throws Exception {
        mockMvc.perform(post("/game/banks/regenerate"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("La regeneración directa del backend rechaza usuarios sin ROLE_ADMIN")
    void authenticatedNonAdminIsForbiddenWithoutRegeneration() throws Exception {
        when(jwtDecoder.decode("user-token")).thenReturn(jwtWithRealmRole("ROLE_USER"));

        mockMvc.perform(post("/game/banks/regenerate")
                        .header("Authorization", "Bearer user-token"))
                .andExpect(status().isForbidden());

        verify(gameBankService, never()).regenerate();
    }

    @Test
    @DisplayName("La regeneración directa del backend acepta el rol realm ROLE_ADMIN")
    void realmAdminCanRegenerate() throws Exception {
        when(jwtDecoder.decode("admin-token")).thenReturn(jwtWithRealmRole("ROLE_ADMIN"));
        when(gameBankService.regenerate())
                .thenReturn(new GameBankDto("API", "API", List.of(), List.of(), 0, 0, null));

        mockMvc.perform(post("/game/banks/regenerate")
                        .header("Authorization", "Bearer admin-token")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"))
                .andExpect(jsonPath("$.triviaSource").value("API"));

        verify(gameBankService).regenerate();
    }

    private Jwt jwtWithRealmRole(String role) {
        return new Jwt(
                role + "-token",
                Instant.now(),
                Instant.now().plusSeconds(3600),
                Map.of("alg", "none"),
                Map.of("sub", "test-user", "realm_access", Map.of("roles", List.of(role))));
    }
}
