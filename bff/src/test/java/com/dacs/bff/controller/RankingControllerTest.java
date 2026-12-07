package com.dacs.bff.controller;

import com.dacs.bff.client.BackendPlayerProfileClient;
import com.dacs.bff.dto.ranking.RankingEntry;
import com.dacs.bff.dto.ranking.RankingResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.time.Instant;
import java.util.List;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class RankingControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean BackendPlayerProfileClient backend;

    @Test
    void exigeJwtYPropagaFiltrosYPosicion() throws Exception {
        mvc.perform(get("/api/ranking/top")).andExpect(status().isUnauthorized());
        var entry = new RankingEntry(8, "sub", "Alice", null, null, "ROSCO",
                300, 3, 5, Instant.parse("2026-01-01T00:00:00Z"), true);
        when(backend.getRanking("SEMANAL", "ROSCO", 3))
                .thenReturn(new RankingResponse("SEMANAL", "ROSCO", 8, List.of(), entry, true));
        mvc.perform(get("/api/ranking/top").with(jwt())
                        .param("periodo", "SEMANAL").param("modo", "ROSCO").param("limit", "3"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.posicionUsuarioActual.posicion").value(8))
                .andExpect(jsonPath("$.posicionUsuarioActual.username").value("Alice"))
                .andExpect(jsonPath("$.historicoEstimado").value(true))
                .andExpect(jsonPath("$.posicionUsuarioActual.historicoEstimado").value(true));
        verify(backend).getRanking("SEMANAL", "ROSCO", 3);
    }

    @Test
    void antiguoPostDePuntajeYaNoModificaElPerfil() throws Exception {
        mvc.perform(post("/api/player/result").with(jwt()).param("puntaje", "99999").param("ganada", "true"))
                .andExpect(status().isGone());
    }

    @Test
    void rechazaFiltrosInvalidosAntesDeLlamarAlBackend() throws Exception {
        mvc.perform(get("/api/ranking/top").with(jwt()).param("modo", "FALSO"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/ranking/top").with(jwt()).param("limit", "101"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/ranking/top").with(jwt()).param("limit", "abc"))
                .andExpect(status().isBadRequest());
        org.mockito.Mockito.verifyNoInteractions(backend);
    }

    @Test
    void accesoDenegadoPorBackendSePropagaComo403() throws Exception {
        org.mockito.Mockito.when(backend.getRanking("GLOBAL", "TODOS", 10))
                .thenThrow(new org.springframework.security.access.AccessDeniedException("Acceso denegado"));
        mvc.perform(get("/api/ranking/top").with(jwt())).andExpect(status().isForbidden());
    }

}
