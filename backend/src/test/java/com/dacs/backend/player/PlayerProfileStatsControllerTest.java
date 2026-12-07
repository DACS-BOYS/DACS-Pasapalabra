package com.dacs.backend.player;

import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PlayerProfileStatsControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PlayerProfileStatsRepository repository;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @BeforeEach
    void clearProfiles() {
        repository.deleteAll();
    }

    @Test
    void returnsPersistedStatsForKeycloakSubject() throws Exception {
        repository.save(new PlayerProfileStatsEntity("keycloak-subject-1", 14, 9, 1540, 3, 12));

        mockMvc.perform(get("/player-profiles/keycloak-subject-1/stats")
                        .with(jwt().jwt(token -> token.subject("keycloak-subject-1")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partidasJugadas").value(14))
                .andExpect(jsonPath("$.partidasGanadas").value(9))
                .andExpect(jsonPath("$.puntajeAcumulado").value(1540))
                .andExpect(jsonPath("$.posicionRankingSemanal").doesNotExist())
                .andExpect(jsonPath("$.posicionRankingGlobal").doesNotExist());
    }

    @Test
    void initializesAndPersistsZeroStatsForNewPlayer() throws Exception {
        mockMvc.perform(get("/player-profiles/unprovisioned-subject/stats")
                        .with(jwt().jwt(token -> token.subject("unprovisioned-subject")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partidasJugadas").value(0))
                .andExpect(jsonPath("$.partidasGanadas").value(0))
                .andExpect(jsonPath("$.puntajeAcumulado").value(0))
                .andExpect(jsonPath("$.posicionRankingSemanal").doesNotExist())
                .andExpect(jsonPath("$.posicionRankingGlobal").doesNotExist());

        org.assertj.core.api.Assertions.assertThat(repository.existsById("unprovisioned-subject")).isTrue();
    }

    @Test
    void directUnauthenticatedAccessIsUnauthorized() throws Exception {
        mockMvc.perform(get("/player-profiles/keycloak-subject-1/stats"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidBearerTokenIsUnauthorized() throws Exception {
        when(jwtDecoder.decode("invalid-token")).thenThrow(new BadJwtException("Invalid JWT"));

        mockMvc.perform(get("/player-profiles/keycloak-subject-1/stats")
                        .header("Authorization", "Bearer invalid-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void differentJwtSubjectIsForbidden() throws Exception {
        mockMvc.perform(get("/player-profiles/keycloak-subject-1/stats")
                        .with(jwt().jwt(token -> token.subject("another-subject"))))
                .andExpect(status().isForbidden());
    }

}
