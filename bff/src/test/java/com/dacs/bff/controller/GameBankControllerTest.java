package com.dacs.bff.controller;

import com.dacs.bff.config.TestSecurityConfig;
import com.dacs.bff.dto.bank.GameBankResponse;
import com.dacs.bff.service.GameBankService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestSecurityConfig.class)
class GameBankControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private GameBankService gameBankService;

    private static final GameBankResponse SAMPLE_RESPONSE = new GameBankResponse(
            "API",
            "API",
            List.of(new GameBankResponse.RoscoBankEntry("A", "ARBOL", "Planta leñosa.")),
            List.of(new GameBankResponse.TriviaBankEntry(
                    "T-1",
                    "CIENCIA",
                    "FACIL",
                    "¿Planeta rojo?",
                    "Marte",
                    List.of("Venus", "Júpiter", "Saturno")
            )),
            1,
            1,
            null
    );

    @Test
    @DisplayName("GET /api/game/banks con ROLE_USER retorna 200 OK")
    void shouldReturnCurrentBankForRoleUser() throws Exception {
        when(gameBankService.getCurrent()).thenReturn(SAMPLE_RESPONSE);

        mockMvc.perform(get("/api/game/banks")
                        .with(jwt()
                                .jwt(jwt -> jwt.claim("preferred_username", "jugador1"))
                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"))
                .andExpect(jsonPath("$.triviaSource").value("API"));

        verify(gameBankService).getCurrent();
    }

    @Test
    @DisplayName("POST /api/game/banks/regenerate sin token retorna 401 Unauthorized")
    void shouldReturnUnauthorizedWhenNoTokenOnRegenerate() throws Exception {
        mockMvc.perform(post("/api/game/banks/regenerate")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("POST /api/game/banks/regenerate con ROLE_USER retorna 403 Forbidden sin invocar GameBankService")
    void shouldReturnForbiddenWhenRoleUserCallsRegenerate() throws Exception {
        mockMvc.perform(post("/api/game/banks/regenerate")
                        .with(jwt()
                                .jwt(jwt -> jwt.claim("preferred_username", "jugador1"))
                                .authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("POST /api/game/banks/regenerate con ROLE_ADMIN retorna 200 OK")
    void shouldReturnOkWhenRoleAdminCallsRegenerate() throws Exception {
        when(gameBankService.regenerate()).thenReturn(SAMPLE_RESPONSE);

        mockMvc.perform(post("/api/game/banks/regenerate")
                        .with(jwt()
                                .jwt(jwt -> jwt.claim("preferred_username", "admin1"))
                                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"))
                .andExpect(jsonPath("$.triviaSource").value("API"));

        verify(gameBankService).regenerate();
    }
}
