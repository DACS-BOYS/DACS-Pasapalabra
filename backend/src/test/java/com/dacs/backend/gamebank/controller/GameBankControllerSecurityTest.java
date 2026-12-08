package com.dacs.backend.gamebank.controller;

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

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class GameBankControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private GameBankService gameBankService;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private static final GameBankDto SAMPLE_BANK = new GameBankDto(
            "API",
            "API",
            List.of(new GameBankDto.RoscoEntry("A", "ARBOL", "Planta leñosa.")),
            List.of(new GameBankDto.TriviaEntry(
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

    private static final String SAMPLE_BODY = """
            {
              "roscoSource": "LOCAL",
              "triviaSource": "LOCAL",
              "rosco": [],
              "trivia": [],
              "roscoChanged": 0,
              "triviaChanged": 0,
              "warning": null
            }
            """;

    private void stubBearerToken(String token, String username, List<String> roles) {
        Jwt jwt = new Jwt(
                token,
                Instant.now(),
                Instant.now().plusSeconds(3600),
                Map.of("alg", "none"),
                Map.of(
                        "sub", "sub-" + username,
                        "preferred_username", username,
                        "realm_access", Map.of("roles", roles)
                )
        );
        when(jwtDecoder.decode(token)).thenReturn(jwt);
    }

    @Test
    @DisplayName("GET /game/banks sin token retorna 401 Unauthorized")
    void getCurrentWithoutTokenReturns401() throws Exception {
        mockMvc.perform(get("/game/banks").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("GET /game/banks con JWT ROLE_USER retorna 200 OK")
    void getCurrentWithRoleUserReturns200() throws Exception {
        stubBearerToken("user-token", "jugador1", List.of("ROLE_USER"));
        when(gameBankService.getCurrent()).thenReturn(SAMPLE_BANK);

        mockMvc.perform(get("/game/banks")
                        .header("Authorization", "Bearer user-token")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"))
                .andExpect(jsonPath("$.triviaSource").value("API"));

        verify(gameBankService).getCurrent();
    }

    @Test
    @DisplayName("POST /game/banks/regenerate sin token retorna 401 Unauthorized")
    void regenerateWithoutTokenReturns401() throws Exception {
        mockMvc.perform(post("/game/banks/regenerate").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("POST /game/banks/regenerate con realm_access.roles ROLE_USER retorna 403 Forbidden sin llamar al servicio")
    void regenerateWithRoleUserReturns403() throws Exception {
        stubBearerToken("user-token", "jugador1", List.of("ROLE_USER"));

        mockMvc.perform(post("/game/banks/regenerate")
                        .header("Authorization", "Bearer user-token")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isForbidden());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("POST /game/banks/regenerate con realm_access.roles ROLE_ADMIN retorna 200 OK")
    void regenerateWithRoleAdminReturns200() throws Exception {
        stubBearerToken("admin-token", "admin1", List.of("ROLE_ADMIN"));
        when(gameBankService.regenerate()).thenReturn(SAMPLE_BANK);

        mockMvc.perform(post("/game/banks/regenerate")
                        .header("Authorization", "Bearer admin-token")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"));

        verify(gameBankService).regenerate();
    }

    @Test
    @DisplayName("PUT /game/banks sin token retorna 401 Unauthorized")
    void replaceWithoutTokenReturns401() throws Exception {
        mockMvc.perform(put("/game/banks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(SAMPLE_BODY))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("PUT /game/banks con ROLE_USER retorna 403 Forbidden sin llamar al servicio")
    void replaceWithRoleUserReturns403() throws Exception {
        stubBearerToken("user-token", "jugador1", List.of("ROLE_USER"));

        mockMvc.perform(put("/game/banks")
                        .header("Authorization", "Bearer user-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(SAMPLE_BODY))
                .andExpect(status().isForbidden());

        verifyNoInteractions(gameBankService);
    }

    @Test
    @DisplayName("PUT /game/banks con ROLE_ADMIN retorna 200 OK")
    void replaceWithRoleAdminReturns200() throws Exception {
        stubBearerToken("admin-token", "admin1", List.of("ROLE_ADMIN"));
        when(gameBankService.replace(any(GameBankDto.class))).thenReturn(SAMPLE_BANK);

        mockMvc.perform(put("/game/banks")
                        .header("Authorization", "Bearer admin-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(SAMPLE_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"));

        verify(gameBankService).replace(any(GameBankDto.class));
    }
}
