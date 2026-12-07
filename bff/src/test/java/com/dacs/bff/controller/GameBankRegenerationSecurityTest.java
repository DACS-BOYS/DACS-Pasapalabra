package com.dacs.bff.controller;

import com.dacs.bff.dto.bank.GameBankResponse;
import com.dacs.bff.service.GameBankService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class GameBankRegenerationSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private GameBankService gameBankService;

    @Test
    @DisplayName("La regeneración del BFF requiere autenticación")
    void anonymousRequestIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/game/banks/regenerate"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("La regeneración del BFF está reservada a ROLE_ADMIN")
    void authenticatedNonAdminIsForbidden() throws Exception {
        mockMvc.perform(post("/api/game/banks/regenerate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER"))))
                .andExpect(status().isForbidden());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("ROLE_ADMIN puede regenerar los bancos sin alterar el contrato JSON")
    void adminCanRegenerateAndReceivesExistingResponse() throws Exception {
        GameBankResponse response = new GameBankResponse(
                "API",
                "API",
                List.of(new GameBankResponse.RoscoBankEntry("A", "ARBOL", "Planta leñosa.")),
                List.of(new GameBankResponse.TriviaBankEntry(
                        "API-1", "CIENCIA", "FACIL", "Pregunta", "Correcta",
                        List.of("Otra", "Otra más", "Última"))),
                1,
                1,
                null);
        when(gameBankService.regenerate()).thenReturn(response);

        mockMvc.perform(post("/api/game/banks/regenerate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.roscoSource").value("API"))
                .andExpect(jsonPath("$.rosco[0].palabra").value("ARBOL"))
                .andExpect(jsonPath("$.trivia[0].idPregunta").value("API-1"))
                .andExpect(jsonPath("$.roscoChanged").value(1))
                .andExpect(jsonPath("$.triviaChanged").value(1));

        verify(gameBankService).regenerate();
    }
}
