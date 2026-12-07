package com.dacs.backend.ranking;

import com.dacs.backend.player.model.ResultadoPartidaEntity;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import java.time.Clock;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class RankingLimiteSemanalTest {
    @Autowired MockMvc mvc;
    @Autowired ResultadoPartidaRepository resultados;
    @MockitoBean Clock clock;

    @BeforeEach
    void preparar() {
        resultados.deleteAll();
        Instant ahora = Instant.parse("2026-01-08T12:00:00Z");
        when(clock.instant()).thenReturn(ahora);
        Instant limite = ahora.minusSeconds(7 * 86400);
        resultados.save(new ResultadoPartidaEntity("a", ResultadoPartidaEntity.ModoJuego.ROSCO, 1000, 1, 1, limite.minusNanos(1000)));
        resultados.save(new ResultadoPartidaEntity("a", ResultadoPartidaEntity.ModoJuego.ROSCO, 10, 1, 1, limite));
        resultados.save(new ResultadoPartidaEntity("a", ResultadoPartidaEntity.ModoJuego.ROSCO, 20, 1, 1, limite.plusNanos(1000)));
        resultados.save(new ResultadoPartidaEntity("a", ResultadoPartidaEntity.ModoJuego.ROSCO, 1000, 1, 1, ahora.plusNanos(1000)));
    }

    @Test
    void incluyeLimiteExactoYExcluyeAnteriorYFuturo() throws Exception {
        mvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("a").claim("preferred_username", "Alice")))
                        .param("periodo", "SEMANAL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.posicionUsuarioActual.puntaje").value(30));
    }
}
