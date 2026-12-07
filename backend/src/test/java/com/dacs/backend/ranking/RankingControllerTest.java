package com.dacs.backend.ranking;

import com.dacs.backend.player.model.ResultadoPartidaEntity;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import com.dacs.backend.player.repository.PlayerIdentityRepository;
import com.dacs.backend.player.model.PlayerIdentityEntity;
import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class RankingControllerTest {
    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ResultadoPartidaRepository resultados;
    @Autowired
    private PlayerProfileStatsRepository profiles;
    @Autowired private PlayerIdentityRepository identities;

    @BeforeEach
    void limpiar() {
        resultados.deleteAll();
        profiles.deleteAll();
        identities.deleteAll();
    }

    @Test
    void devuelveRankingSemanalDesdeResultadosPersistidos() throws Exception {
        resultados.save(new ResultadoPartidaEntity(
                "user-a",
                ResultadoPartidaEntity.ModoJuego.ROSCO,
                2400,
                24,
                24,
                Instant.now()));
        resultados.flush();

        mockMvc.perform(get("/ranking/top")
                        .with(jwt().jwt(token -> token.subject("user-a")))
                        .param("periodo", "SEMANAL")
                        .param("modo", "TODOS")
                        .param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJugadores").value(1))
                .andExpect(jsonPath("$.topJugadores[0].idUsuario").value("user-a"))
                .andExpect(jsonPath("$.topJugadores[0].puntaje").value(2400));
    }

    @Test
    void filtraRankingPorModoTrivia() throws Exception {
        resultados.save(new ResultadoPartidaEntity(
                "trivia-user",
                ResultadoPartidaEntity.ModoJuego.TRIVIA,
                500,
                5,
                5,
                Instant.now()));
        resultados.flush();

        mockMvc.perform(get("/ranking/top")
                        .with(jwt().jwt(token -> token.subject("trivia-user")))
                        .param("periodo", "GLOBAL")
                        .param("modo", "TRIVIA")
                        .param("limit", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topJugadores[0].idUsuario").value("trivia-user"));
    }

    @Test
    void historicoSoloEnGlobalTodosYResultadosNuevosSinDuplicar() throws Exception {
        profiles.save(new PlayerProfileStatsEntity("user-a", 3, 1, 500, null, null));
        profiles.save(new PlayerProfileStatsEntity("user-b", 1, 1, 700, null, null));
        resultados.save(new ResultadoPartidaEntity("partida-1", "user-a", "Alice",
                ResultadoPartidaEntity.ModoJuego.TRIVIA, 100, 1, 1, true, Instant.now().minusSeconds(10)));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a")))
                        .param("periodo", "GLOBAL").param("modo", "TODOS"))
                .andExpect(jsonPath("$.topJugadores[0].puntaje").value(700))
                .andExpect(jsonPath("$.topJugadores[0].fechaRegistro").doesNotExist())
                .andExpect(jsonPath("$.topJugadores[1].puntaje").value(600));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a")))
                        .param("periodo", "GLOBAL").param("modo", "TRIVIA"))
                .andExpect(jsonPath("$.topJugadores[0].puntaje").value(100));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a")))
                        .param("periodo", "SEMANAL").param("modo", "TODOS"))
                .andExpect(jsonPath("$.topJugadores[0].puntaje").value(100));
    }

    @Test
    void rankingYPerfilUsanAcumuladoAnteAmbiguedadSinExcluirOtrosJugadores() throws Exception {
        profiles.save(new PlayerProfileStatsEntity("user-a", 1, 1, 500, null, null));
        profiles.save(new PlayerProfileStatsEntity("user-b", 0, 0, 0, null, null));
        profiles.save(new PlayerProfileStatsEntity("user-c", 1, 1, 700, null, null));
        profiles.save(new PlayerProfileStatsEntity("user-z", 1, 0, 0, null, null));
        resultados.save(new ResultadoPartidaEntity("user-a", ResultadoPartidaEntity.ModoJuego.ROSCO,
                200, 5, 5, Instant.now().minusSeconds(10)));
        resultados.save(new ResultadoPartidaEntity("new-a", "user-a", "Alice",
                ResultadoPartidaEntity.ModoJuego.TRIVIA, 100, 1, 1, true, Instant.now().minusSeconds(1)));
        resultados.save(new ResultadoPartidaEntity("user-b", ResultadoPartidaEntity.ModoJuego.ROSCO,
                400, 4, 4, Instant.now().minusSeconds(10)));
        resultados.save(new ResultadoPartidaEntity("new-b", "user-b", "Bob",
                ResultadoPartidaEntity.ModoJuego.TRIVIA, 20, 1, 1, false, Instant.now().minusSeconds(1)));
        resultados.save(new ResultadoPartidaEntity("future-b", "user-b", "Bob",
                ResultadoPartidaEntity.ModoJuego.TRIVIA, 999, 1, 1, true, Instant.now().plusSeconds(3600)));
        resultados.save(new ResultadoPartidaEntity("user-d", ResultadoPartidaEntity.ModoJuego.ROSCO,
                50, 1, 1, Instant.now().minusSeconds(10)));
        resultados.save(new ResultadoPartidaEntity("new-e", "user-e", "Eve",
                ResultadoPartidaEntity.ModoJuego.TRIVIA, 25, 1, 1, true, Instant.now().minusSeconds(1)));
        resultados.save(new ResultadoPartidaEntity("user-z", ResultadoPartidaEntity.ModoJuego.ROSCO,
                30, 1, 1, Instant.now().minusSeconds(10)));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJugadores").value(6))
                .andExpect(jsonPath("$.historicoEstimado").value(true))
                .andExpect(jsonPath("$.topJugadores[0].idUsuario").value("user-c"))
                .andExpect(jsonPath("$.topJugadores[0].puntaje").value(700))
                .andExpect(jsonPath("$.topJugadores[0].historicoEstimado").value(false))
                .andExpect(jsonPath("$.topJugadores[1].idUsuario").value("user-a"))
                .andExpect(jsonPath("$.topJugadores[1].puntaje").value(600))
                .andExpect(jsonPath("$.topJugadores[1].historicoEstimado").value(true))
                .andExpect(jsonPath("$.topJugadores[2].idUsuario").value("user-b"))
                .andExpect(jsonPath("$.topJugadores[2].puntaje").value(420))
                .andExpect(jsonPath("$.topJugadores[2].historicoEstimado").value(false))
                .andExpect(jsonPath("$.topJugadores[3].idUsuario").value("user-d"))
                .andExpect(jsonPath("$.topJugadores[3].puntaje").value(50))
                .andExpect(jsonPath("$.topJugadores[4].idUsuario").value("user-e"))
                .andExpect(jsonPath("$.topJugadores[4].puntaje").value(25))
                .andExpect(jsonPath("$.topJugadores[5].idUsuario").value("user-z"))
                .andExpect(jsonPath("$.topJugadores[5].puntaje").value(0))
                .andExpect(jsonPath("$.topJugadores[5].historicoEstimado").value(true));
        mockMvc.perform(get("/player-profiles/user-a/stats").with(jwt().jwt(t -> t.subject("user-a"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.puntajeAcumulado").value(600))
                .andExpect(jsonPath("$.partidasJugadas").value(2))
                .andExpect(jsonPath("$.partidasGanadas").value(2))
                .andExpect(jsonPath("$.historicoEstimado").value(true));
        mockMvc.perform(get("/player-profiles/user-b/stats").with(jwt().jwt(t -> t.subject("user-b"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.puntajeAcumulado").value(420))
                .andExpect(jsonPath("$.partidasJugadas").value(2))
                .andExpect(jsonPath("$.historicoEstimado").value(true));
        mockMvc.perform(get("/player-profiles/user-c/stats").with(jwt().jwt(t -> t.subject("user-c"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.puntajeAcumulado").value(700))
                .andExpect(jsonPath("$.historicoEstimado").value(false));
        mockMvc.perform(get("/player-profiles/user-d/stats").with(jwt().jwt(t -> t.subject("user-d"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.puntajeAcumulado").value(50))
                .andExpect(jsonPath("$.partidasJugadas").value(1))
                .andExpect(jsonPath("$.historicoEstimado").value(true));
        mockMvc.perform(get("/player-profiles/user-e/stats").with(jwt().jwt(t -> t.subject("user-e"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.puntajeAcumulado").value(25))
                .andExpect(jsonPath("$.historicoEstimado").value(false));
        mockMvc.perform(get("/player-profiles/user-z/stats").with(jwt().jwt(t -> t.subject("user-z"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.puntajeAcumulado").value(0))
                .andExpect(jsonPath("$.historicoEstimado").value(true));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a"))).param("modo", "ROSCO"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJugadores").value(4))
                .andExpect(jsonPath("$.topJugadores[0].puntaje").value(400))
                .andExpect(jsonPath("$.topJugadores[1].puntaje").value(200))
                .andExpect(jsonPath("$.historicoEstimado").value(false));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a"))).param("periodo", "SEMANAL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJugadores").value(5))
                .andExpect(jsonPath("$.historicoEstimado").value(false));
    }

    @Test
    void ordenaEmpatesYCalculaPosicionFueraDelLimiteConFechasReales() throws Exception {
        Instant ahora = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        resultados.save(new ResultadoPartidaEntity("partida-a", "user-a", "Alfa", ResultadoPartidaEntity.ModoJuego.ROSCO,
                100, 1, 2, false, ahora.minusSeconds(100)));
        resultados.save(new ResultadoPartidaEntity("partida-b", "user-b", "Beta", ResultadoPartidaEntity.ModoJuego.TRIVIA,
                100, 1, 1, true, ahora.minusSeconds(90)));
        resultados.save(new ResultadoPartidaEntity("partida-c", "user-c", "Gamma", ResultadoPartidaEntity.ModoJuego.TRIVIA,
                20, 0, 1, false, ahora.minusSeconds(8 * 86400)));
        resultados.save(new ResultadoPartidaEntity("partida-f", "future", "Futuro", ResultadoPartidaEntity.ModoJuego.ROSCO,
                999, 1, 1, true, ahora.plusSeconds(86400)));
        var alfa = new PlayerIdentityEntity("user-a");
        alfa.setUsername("Alfa");
        identities.save(alfa);

        mockMvc.perform(get("/ranking/top").with(jwt().jwt(token -> token.subject("user-b").claim("preferred_username", "Beta")))
                        .param("periodo", "SEMANAL").param("limit", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalJugadores").value(2))
                .andExpect(jsonPath("$.topJugadores[0].username").value("Alfa"))
                .andExpect(jsonPath("$.topJugadores[0].fechaRegistro").value(ahora.minusSeconds(100).toString()))
                .andExpect(jsonPath("$.posicionUsuarioActual.posicion").value(2))
                .andExpect(jsonPath("$.posicionUsuarioActual.username").value("Beta"));
        mockMvc.perform(get("/ranking/top").with(jwt()).param("modo", "FALSO"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/ranking/top")).andExpect(status().isUnauthorized());
    }

    @Test
    void usaIdentidadVerificadaYAvatarPersistidoNoElNombreDelResultado() throws Exception {
        resultados.save(new ResultadoPartidaEntity("partida-a", "user-a", "NombreViejo",
                ResultadoPartidaEntity.ModoJuego.ROSCO, 100, 1, 2, false, Instant.now().minusSeconds(10)));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("otro"))))
                .andExpect(jsonPath("$.topJugadores[0].username").doesNotExist())
                .andExpect(jsonPath("$.topJugadores[0].avatarUrl").doesNotExist());
        mockMvc.perform(get("/player-profiles/me/identity").with(jwt().jwt(t -> t.subject("user-a").claim("preferred_username", "NombreNuevo"))))
                .andExpect(status().isOk());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/player-profiles/me/identity/avatar")
                        .with(jwt().jwt(t -> t.subject("user-a").claim("preferred_username", "NombreNuevo")))
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON).content("{\"avatarSet\":\"set3\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("otro"))))
                .andExpect(jsonPath("$.topJugadores[0].username").value("NombreNuevo"))
                .andExpect(jsonPath("$.topJugadores[0].avatarSet").value("set3"))
                .andExpect(jsonPath("$.topJugadores[0].avatarUrl").value("https://robohash.dark-gaming.com/NombreNuevo?set=set3"));
        mockMvc.perform(get("/player-profiles/me/identity").with(jwt().jwt(t -> t.subject("user-a").claim("preferred_username", "NombreActual"))))
                .andExpect(status().isOk());
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("otro"))))
                .andExpect(jsonPath("$.topJugadores[0].username").value("NombreActual"))
                .andExpect(jsonPath("$.topJugadores[0].avatarSet").value("set3"));
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/player-profiles/me/identity/avatar")
                        .with(jwt().jwt(t -> t.subject("user-a"))).contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                        .content("{\"avatarSet\":\"fake\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/player-profiles/me/identity/avatar")
                        .contentType(org.springframework.http.MediaType.APPLICATION_JSON).content("{\"avatarSet\":\"set2\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void primeraConsultaPersisteAvatarPredeterminadoCoherenteConPerfil() throws Exception {
        resultados.save(new ResultadoPartidaEntity("user-a", ResultadoPartidaEntity.ModoJuego.ROSCO,
                100, 1, 1, Instant.now().minusSeconds(1)));
        mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("user-a").claim("preferred_username", "Alice"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topJugadores[0].avatarSet").value("set1"))
                .andExpect(jsonPath("$.topJugadores[0].avatarUrl").value("https://robohash.dark-gaming.com/Alice?set=set1"));
        org.junit.jupiter.api.Assertions.assertEquals("set1", identities.findById("user-a").orElseThrow().getAvatarSet());
        mockMvc.perform(get("/player-profiles/me/identity").with(jwt().jwt(t -> t.subject("user-a").claim("preferred_username", "Alice"))))
                .andExpect(jsonPath("$.avatarSet").value("set1"));
        identities.save(new PlayerIdentityEntity("user-b"));
        mockMvc.perform(get("/player-profiles/me/identity").with(jwt().jwt(t -> t.subject("user-b").claim("preferred_username", "Bob"))))
                .andExpect(jsonPath("$.avatarSet").value("set1"));
        org.junit.jupiter.api.Assertions.assertEquals("set1", identities.findById("user-b").orElseThrow().getAvatarSet());
    }

    @Test
    void perfilYRankingConcurrentesCreanUnaSolaIdentidad() throws Exception {
        var latch = new java.util.concurrent.CountDownLatch(1);
        try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var ranking = executor.submit(() -> {
                latch.await(5, java.util.concurrent.TimeUnit.SECONDS);
                return mockMvc.perform(get("/ranking/top").with(jwt().jwt(t -> t.subject("nuevo").claim("preferred_username", "Alice"))))
                        .andReturn().getResponse().getStatus();
            });
            var perfil = executor.submit(() -> {
                latch.await(5, java.util.concurrent.TimeUnit.SECONDS);
                return mockMvc.perform(get("/player-profiles/me/identity").with(jwt().jwt(t -> t.subject("nuevo").claim("preferred_username", "Alice"))))
                        .andReturn().getResponse().getStatus();
            });
            latch.countDown();
            org.junit.jupiter.api.Assertions.assertEquals(200, ranking.get(10, java.util.concurrent.TimeUnit.SECONDS));
            org.junit.jupiter.api.Assertions.assertEquals(200, perfil.get(10, java.util.concurrent.TimeUnit.SECONDS));
        }
        org.junit.jupiter.api.Assertions.assertEquals(1, identities.count());
        org.junit.jupiter.api.Assertions.assertEquals("set1", identities.findById("nuevo").orElseThrow().getAvatarSet());
    }
}
