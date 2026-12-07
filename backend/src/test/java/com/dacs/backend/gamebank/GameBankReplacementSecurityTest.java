package com.dacs.backend.gamebank;

import com.dacs.backend.gamebank.dto.GameBankDto;
import com.dacs.backend.gamebank.repository.RoscoBankRepository;
import com.dacs.backend.gamebank.service.GameBankService;
import com.dacs.backend.trivia.repository.TriviaBankRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class GameBankReplacementSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private GameBankService gameBankService;

    @Autowired
    private RoscoBankRepository roscoBankRepository;

    @Autowired
    private TriviaBankRepository triviaBankRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    private GameBankDto originalBank;
    private GameBankDto replacementBank;

    @BeforeEach
    void setUp() {
        triviaBankRepository.deleteAll();
        roscoBankRepository.deleteAll();
        originalBank = new GameBankDto(
                "LOCAL",
                "LOCAL",
                List.of(new GameBankDto.RoscoEntry("A", "ARBOL", "Planta leñosa.")),
                List.of(new GameBankDto.TriviaEntry(
                        "LOCAL-1", "CIENCIA", "FACIL", "Pregunta inicial", "Marte",
                        List.of("Venus", "Júpiter", "Saturno"))),
                0,
                0,
                null);
        replacementBank = new GameBankDto(
                "API",
                "API",
                List.of(new GameBankDto.RoscoEntry("B", "BARCO", "Embarcación.")),
                List.of(new GameBankDto.TriviaEntry(
                        "API-1", "GEOGRAFIA", "MEDIA", "Pregunta nueva", "Océano",
                        List.of("Río", "Lago", "Mar"))),
                1,
                1,
                null);
        gameBankService.replace(originalBank);
    }

    @Test
    void anonymousPutIsUnauthorizedAndDoesNotChangePersistedBank() throws Exception {
        mockMvc.perform(put("/game/banks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(replacementBank)))
                .andExpect(status().isUnauthorized());

        assertPersistedBankUnchanged();
    }

    @Test
    void authenticatedNonAdminPutIsForbiddenAndDoesNotChangePersistedBank() throws Exception {
        when(jwtDecoder.decode("user-token")).thenReturn(jwtWithRealmRole("ROLE_USER"));

        mockMvc.perform(put("/game/banks")
                        .header("Authorization", "Bearer user-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(replacementBank)))
                .andExpect(status().isForbidden());

        assertPersistedBankUnchanged();
    }

    @Test
    void realmAdminCanReplacePersistedBank() throws Exception {
        when(jwtDecoder.decode("admin-token")).thenReturn(jwtWithRealmRole("ROLE_ADMIN"));

        mockMvc.perform(put("/game/banks")
                        .header("Authorization", "Bearer admin-token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(replacementBank)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roscoSource").value("API"))
                .andExpect(jsonPath("$.rosco[0].palabra").value("BARCO"))
                .andExpect(jsonPath("$.trivia[0].idPregunta").value("API-1"));

        assertThat(gameBankService.getCurrent().rosco())
                .extracting(GameBankDto.RoscoEntry::palabra)
                .containsExactly("BARCO");
        assertThat(gameBankService.getCurrent().trivia())
                .extracting(GameBankDto.TriviaEntry::idPregunta)
                .containsExactly("API-1");
    }

    @Test
    void anonymousGetRemainsAvailable() throws Exception {
        mockMvc.perform(get("/game/banks").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rosco[0].palabra").value("ARBOL"))
                .andExpect(jsonPath("$.trivia[0].idPregunta").value("LOCAL-1"));
    }

    private void assertPersistedBankUnchanged() {
        assertThat(gameBankService.getCurrent().rosco())
                .extracting(GameBankDto.RoscoEntry::palabra)
                .containsExactly("ARBOL");
        assertThat(gameBankService.getCurrent().trivia())
                .extracting(GameBankDto.TriviaEntry::idPregunta)
                .containsExactly("LOCAL-1");
        assertThat(roscoBankRepository.findAll()).hasSize(1);
        assertThat(triviaBankRepository.findAll()).hasSize(1);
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
