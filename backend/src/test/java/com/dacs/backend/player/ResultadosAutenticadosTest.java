package com.dacs.backend.player;

import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.rosco.service.PartidaRoscoServiceImpl;
import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import com.dacs.backend.player.repository.PlayerIdentityRepository;
import com.dacs.backend.trivia.model.TriviaBankEntity;
import com.dacs.backend.trivia.repository.TriviaBankRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.JwtRequestPostProcessor;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.time.Instant;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class ResultadosAutenticadosTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired TriviaBankRepository banco;
    @Autowired ResultadoPartidaRepository resultados;
    @Autowired PartidaRoscoRepository rosco;
    @Autowired PlayerProfileStatsRepository perfiles;
    @Autowired PlayerIdentityRepository identities;
    @Autowired JdbcTemplate jdbc;
    @Autowired PartidaRoscoServiceImpl vencimientos;

    JwtRequestPostProcessor usuario(String sub, String nombre) {
        return jwt().jwt(token -> token.subject(sub).claim("preferred_username", nombre));
    }

    @BeforeEach
    void limpiar() {
        resultados.deleteAll();
        perfiles.deleteAll();
        identities.deleteAll();
        banco.deleteAll();
        banco.save(new TriviaBankEntity("q1", "CIENCIA", "FACIL", "Pregunta", "Correcta",
                List.of("Otra", "Tercera", "Cuarta")));
    }

    @Test
    void triviaVinculaJugadorValidaPropiedadYRegistraUnaSolaVez() throws Exception {
        perfiles.save(new PlayerProfileStatsEntity("alice-id", 2, 1, 500, null, null));
        var inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preguntaActual.opcionCorrecta").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String id = partida.get("idPartida").asText();
        String pregunta = partida.get("preguntaActual").get("idPregunta").asText();
        String body = json.writeValueAsString(java.util.Map.of(
                "idPartida", id, "idPregunta", pregunta, "opcionSeleccionada", "Correcta",
                "tiempoRestante", 999999));
        mvc.perform(post("/partidas/trivia/responder").with(usuario("bob-id", "Bob"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.partidaFinalizada").value(true))
                .andExpect(jsonPath("$.puntosTotalesPregunta").value(org.hamcrest.Matchers.lessThanOrEqualTo(200)));
        assertEquals(1, resultados.count());
        mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));
        mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk());
        assertEquals(1, resultados.count());
        var resultado = resultados.findAll().get(0);
        assertEquals("alice-id", resultado.getIdUsuario());
        assertEquals("Alice", resultado.getUsername());
        assertEquals(id, resultado.getIdPartida());
        mvc.perform(get("/ranking/top").with(usuario("bob-id", "Bob")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.topJugadores[0].username").value("Alice"))
                .andExpect(jsonPath("$.topJugadores[0].avatarSet").value("set1"));
        mvc.perform(get("/ranking/top").with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.topJugadores[0].username").value("Alice"))
                .andExpect(jsonPath("$.posicionUsuarioActual.posicion").value(1));
        mvc.perform(get("/player-profiles/alice-id/stats").with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.partidasJugadas").value(3))
                .andExpect(jsonPath("$.partidasGanadas").value(2))
                .andExpect(jsonPath("$.puntajeAcumulado").value(500 + resultado.getPuntaje()));
        mvc.perform(post("/player-profiles/alice-id/result").with(usuario("alice-id", "Alice"))
                        .param("puntaje", "99999").param("ganada", "true"))
                .andExpect(status().isGone());
    }

    @Test
    void noSePuedeConfirmarTriviaAntesDeResponderYAbandonarlaNoPuntua() throws Exception {
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1")).andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String id = partida.get("idPartida").asText();
        String avisoPrematuro = json.writeValueAsString(java.util.Map.of("idPartida", id,
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "", "tiempoRestante", 0));
        mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(avisoPrematuro))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("ABANDONADA"));
        mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("ABANDONADA"));
        assertEquals(0, resultados.count());
    }

    @Test
    void respuestaConfirmacionYAbandonoConcurrentesSoloPuntuanSiFinalizaPrimero() throws Exception {
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1")).andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String id = partida.get("idPartida").asText();
        String body = json.writeValueAsString(java.util.Map.of("idPartida", id,
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "Correcta", "tiempoRestante", 20));
        var latch = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(3)) {
            var respuesta = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body)).andReturn().getResponse().getStatus();
            });
            var confirmar = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getStatus();
            });
            var abandonar = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getContentAsString();
            });
            latch.countDown();
            int estadoRespuesta = respuesta.get(10, TimeUnit.SECONDS);
            int estadoConfirmacion = confirmar.get(10, TimeUnit.SECONDS);
            String estado = json.readTree(abandonar.get(10, TimeUnit.SECONDS)).get("estadoPartida").asText();
            if ("COMPLETADA".equals(estado)) {
                assertEquals(200, estadoRespuesta);
                org.junit.jupiter.api.Assertions.assertTrue(List.of(200, 400).contains(estadoConfirmacion));
                assertEquals(1, resultados.count());
            } else {
                assertEquals("ABANDONADA", estado);
                assertEquals(0, resultados.count());
            }
        }
    }

    @Test
    void partidaInconclusaNoSeRegistraYNoAdmiteOtroPropietario() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        mvc.perform(get("/partidas/rosco/{id}", id)).andExpect(status().isUnauthorized());
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("bob-id", "Bob")))
                .andExpect(status().isForbidden());
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk());
        jdbc.update("update partida_rosco set iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(600)), id);
        vencimientos.procesarVencimiento(id);
        mvc.perform(get("/partidas/rosco/{id}", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("FINALIZADA"));
        assertEquals(0, resultados.count());
    }

    @Test
    void agotamientoRoscoSeRegistraUnaVezConFechaDeVencimiento() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        Instant vencimiento = Instant.now().minusSeconds(10).truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        jdbc.update("update partida_rosco set iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(vencimiento.minusSeconds(120)), id);
        for (int i = 0; i < 2; i++) {
            mvc.perform(get("/partidas/rosco/{id}", id).with(usuario("alice-id", "Alice")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("TIEMPO_AGOTADO"));
        }
        assertEquals(1, resultados.count());
        mvc.perform(post("/partidas/rosco/{id}/confirmar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk());
        assertEquals(1, resultados.count());
        assertEquals(vencimiento, resultados.findAll().get(0).getJugadaEn());
    }

    @Test
    void procesoDeVencimientosNoPuntuaDesconexion() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        Instant vencimiento = Instant.now().minusSeconds(400).truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        jdbc.update("update partida_rosco set iniciada_en = ?, puntaje = 100 where id_partida = ?",
                java.sql.Timestamp.from(vencimiento.minusSeconds(120)), id);
        vencimientos.procesarVencimiento(id);
        vencimientos.procesarVencimiento(id);
        assertEquals(0, resultados.count());
        assertEquals(com.dacs.backend.rosco.model.EstadoPartida.TIEMPO_AGOTADO, rosco.findById(id).orElseThrow().getEstadoPartida());
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("FINALIZADA"))
                .andExpect(jsonPath("$.puntaje").value(0));
        assertEquals(0, resultados.count());
    }

    @Test
    void roscoVencidoPorSchedulerSoloPuntuaCuandoClienteConsulta() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update partida_rosco set iniciada_en = ?, puntaje = 100 where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(130)), id);
        vencimientos.procesarVencimiento(id);
        assertEquals(0, resultados.count());
        for (int i = 0; i < 2; i++) {
            mvc.perform(get("/partidas/rosco/{id}", id).with(usuario("alice-id", "Alice")))
                    .andExpect(jsonPath("$.estadoPartida").value("TIEMPO_AGOTADO"));
            assertEquals(1, resultados.count());
        }
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("TIEMPO_AGOTADO"));
        assertEquals(1, resultados.count());
        assertEquals(100, resultados.findAll().get(0).getPuntaje());
    }

    @Test
    void cierreExplicitoDespuesDelVencimientoNoRegistraPuntos() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update partida_rosco set iniciada_en = ?, puntaje = 100 where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(130)), id);
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estadoPartida").value("FINALIZADA"))
                .andExpect(jsonPath("$.puntaje").value(0));
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("FINALIZADA"))
                .andExpect(jsonPath("$.puntaje").value(0));
        assertEquals(0, resultados.count());
    }

    @Test
    void consultarYAbandonarSimultaneamenteAlVencerRespetanLaPrimeraTransaccion() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update partida_rosco set iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(130)), id);
        var latch = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var consulta = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(get("/partidas/rosco/{id}", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getContentAsString();
            });
            var cierre = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getContentAsString();
            });
            latch.countDown();
            String estadoConsulta = json.readTree(consulta.get(10, TimeUnit.SECONDS)).get("estadoPartida").asText();
            org.junit.jupiter.api.Assertions.assertTrue(List.of("TIEMPO_AGOTADO", "FINALIZADA").contains(estadoConsulta));
            String estadoCierre = json.readTree(cierre.get(10, TimeUnit.SECONDS)).get("estadoPartida").asText();
            assertEquals(estadoConsulta, estadoCierre);
            assertEquals("TIEMPO_AGOTADO".equals(estadoCierre) ? 1 : 0, resultados.count());
        }
    }

    @Test
    void respuestaFinalYAbandonoConcurrentesRespetanLaPrimeraTransaccion() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update letra_rosco set estado = 'ACERTADA' where id_partida = ? and orden > 0", id);
        String body = json.writeValueAsString(java.util.Map.of(
                "idPartida", id, "letra", "A", "respuesta", "ARCADE"));
        var latch = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var respuesta = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/rosco/respuestas").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body)).andReturn().getResponse();
            });
            var cierre = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse();
            });
            latch.countDown();
            var respuestaHttp = respuesta.get(10, TimeUnit.SECONDS);
            var cierreHttp = cierre.get(10, TimeUnit.SECONDS);
            var partidaCerrada = json.readTree(cierreHttp.getContentAsString());
            if (respuestaHttp.getStatus() == 200) {
                assertEquals(200, cierreHttp.getStatus());
                assertEquals("COMPLETADA", partidaCerrada.get("estadoPartida").asText());
                assertEquals(100, partidaCerrada.get("puntaje").asInt());
                assertEquals(1, resultados.count());
            } else {
                assertEquals(400, respuestaHttp.getStatus());
                assertEquals("FINALIZADA", partidaCerrada.get("estadoPartida").asText());
                assertEquals(0, partidaCerrada.get("puntaje").asInt());
                assertEquals(0, resultados.count());
            }
        }
    }

    @Test
    void ultimaRespuestaIncorrectaPuntuaAunqueSeSalgaDuranteRevelacion() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update letra_rosco set estado = 'ACERTADA' where id_partida = ? and orden > 0", id);
        String body = json.writeValueAsString(java.util.Map.of("idPartida", id, "letra", "A", "respuesta", "incorrecta"));
        mvc.perform(post("/partidas/rosco/respuestas").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.esCorrecta").value(false))
                .andExpect(jsonPath("$.partidaFinalizada").value(true));
        assertEquals(1, resultados.count());
        jdbc.update("update partida_rosco set revelacion_iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().plusSeconds(5)), id);
        mvc.perform(post("/partidas/rosco/{id}/confirmar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk());
        assertEquals(1, resultados.count());
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));
        mvc.perform(post("/partidas/rosco/{id}/reanudar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isBadRequest());
        jdbc.update("update partida_rosco set revelacion_iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(5)), id);
        vencimientos.procesarVencimiento(id);
        vencimientos.procesarVencimiento(id);
        assertEquals(1, resultados.count());
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));
        assertEquals(1, resultados.count());
    }

    @Test
    void ultimaRespuestaCorrectaRegistraAntesDeConsultarYConservaPuntosAlSalir() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update letra_rosco set estado = 'ACERTADA' where id_partida = ? and orden > 0", id);
        String palabra = jdbc.queryForObject("select palabra from letra_rosco where id_partida = ? and orden = 0",
                String.class, id);
        String body = json.writeValueAsString(java.util.Map.of("idPartida", id, "letra", "A", "respuesta", palabra));
        mvc.perform(post("/partidas/rosco/respuestas").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.partidaFinalizada").value(true));
        assertEquals(1, resultados.count());
        assertEquals(100, resultados.findAll().get(0).getPuntaje());
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));
        assertEquals(1, resultados.count());
    }

    @Test
    void respuestasSimultaneasRegistranUnaSolaVez() throws Exception {
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String body = json.writeValueAsString(java.util.Map.of(
                "idPartida", partida.get("idPartida").asText(),
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "Correcta", "tiempoRestante", 20));
        var inicioSimultaneo = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var tarea = (java.util.concurrent.Callable<Integer>) () -> {
                if (!inicioSimultaneo.await(5, TimeUnit.SECONDS)) throw new IllegalStateException();
                return mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                        .andReturn().getResponse().getStatus();
            };
            var primera = executor.submit(tarea);
            var segunda = executor.submit(tarea);
            inicioSimultaneo.countDown();
            assertEquals(List.of(200, 400), java.util.stream.Stream.of(
                    primera.get(10, TimeUnit.SECONDS), segunda.get(10, TimeUnit.SECONDS)).sorted().toList());
        }
        assertEquals(1, resultados.count());
    }

    @Test
    void triviaVencidaRequiereAvisoDelClienteYRegistraAutomaticamente() throws Exception {
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String id = partida.get("idPartida").asText();
        Instant vencimiento = Instant.now().minusSeconds(10).truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        jdbc.update("update partida_trivia set pregunta_iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(vencimiento.minusSeconds(20)), id);
        mvc.perform(get("/partidas/trivia/{id}", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("EN_PROGRESO"));
        assertEquals(0, resultados.count());
        String body = json.writeValueAsString(java.util.Map.of("idPartida", id,
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "", "tiempoRestante", 0));
        mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andExpect(jsonPath("$.partidaFinalizada").value(true))
                .andExpect(jsonPath("$.esCorrecta").value(false));
        assertEquals(1, resultados.count());
        assertEquals(vencimiento, resultados.findAll().get(0).getJugadaEn());
        mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));
        assertEquals(1, resultados.count());
    }

    @Test
    void triviaAbandonoConfirmadoNoSeConvierteEnVencimiento() throws Exception {
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("ABANDONADA"));
        jdbc.update("update partida_trivia set pregunta_iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(50)), id);
        mvc.perform(get("/partidas/trivia/{id}", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("ABANDONADA"));
        assertEquals(0, resultados.count());
    }

    @Test
    void triviaPreguntaNoFinalVencidaNoCompletaLaRonda() throws Exception {
        banco.save(new TriviaBankEntity("q2", "CIENCIA", "FACIL", "Pregunta 2", "Sí",
                List.of("No", "Otra", "Cuarta")));
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "2")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update partida_trivia set pregunta_iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(30)), id);
        mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoPartida").value("ABANDONADA"));
        assertEquals(0, resultados.count());
    }

    @Test
    void triviaCierreYRespuestaTrasVencimientoSeReconcilian() throws Exception {
        String inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String id = partida.get("idPartida").asText();
        jdbc.update("update partida_trivia set pregunta_iniciada_en = ? where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(30)), id);
        String body = json.writeValueAsString(java.util.Map.of("idPartida", id,
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "", "tiempoRestante", 0));
        var latch = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var respuesta = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                                .contentType(MediaType.APPLICATION_JSON).content(body))
                        .andReturn().getResponse().getStatus();
            });
            var cierre = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getStatus();
            });
            latch.countDown();
            int estadoRespuesta = respuesta.get(10, TimeUnit.SECONDS);
            org.junit.jupiter.api.Assertions.assertTrue(List.of(200, 400).contains(estadoRespuesta));
            assertEquals(200, cierre.get(10, TimeUnit.SECONDS));
            assertEquals(estadoRespuesta == 200 ? 1 : 0, resultados.count());
        }
    }

    @Test
    void triviaConfirmacionYAbandonoConcurrentesProducenUnUnicoEstado() throws Exception {
        var inicio = mvc.perform(post("/partidas/trivia/start").with(usuario("alice-id", "Alice"))
                        .param("cantidad", "1")).andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String id = partida.get("idPartida").asText();
        String body = json.writeValueAsString(java.util.Map.of("idPartida", id,
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "Correcta", "tiempoRestante", 20));
        mvc.perform(post("/partidas/trivia/responder").with(usuario("alice-id", "Alice"))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk());
        assertEquals(1, resultados.count());
        var latch = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var confirmar = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getContentAsString();
            });
            var abandonar = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/trivia/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getContentAsString();
            });
            latch.countDown();
            String estado = json.readTree(abandonar.get(10, TimeUnit.SECONDS)).get("estadoPartida").asText();
            assertEquals(estado, json.readTree(confirmar.get(10, TimeUnit.SECONDS)).get("estadoPartida").asText());
            assertEquals("COMPLETADA".equals(estado) ? 1 : 0, resultados.count());
            mvc.perform(post("/partidas/trivia/{id}/siguiente", id).with(usuario("alice-id", "Alice")))
                    .andExpect(jsonPath("$.estadoPartida").value(estado));
            assertEquals("COMPLETADA".equals(estado) ? 1 : 0, resultados.count());
        }
    }

    @Test
    void roscoConfirmacionYAbandonoConcurrentesRespetanPropiedadYNoDuplican() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update partida_rosco set iniciada_en = ?, puntaje = 100 where id_partida = ?",
                java.sql.Timestamp.from(Instant.now().minusSeconds(130)), id);
        mvc.perform(post("/partidas/rosco/{id}/confirmar", id).with(usuario("bob-id", "Bob")))
                .andExpect(status().isForbidden());
        assertEquals(0, resultados.count());
        var latch = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var confirmar = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/rosco/{id}/confirmar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getStatus();
            });
            var abandonar = executor.submit(() -> {
                latch.await(5, TimeUnit.SECONDS);
                return mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                        .andReturn().getResponse().getContentAsString();
            });
            latch.countDown();
            int estadoConfirmacion = confirmar.get(10, TimeUnit.SECONDS);
            String estado = json.readTree(abandonar.get(10, TimeUnit.SECONDS)).get("estadoPartida").asText();
            if (estadoConfirmacion == 200) {
                assertEquals("TIEMPO_AGOTADO", estado);
                assertEquals(1, resultados.count());
                mvc.perform(post("/partidas/rosco/{id}/confirmar", id).with(usuario("alice-id", "Alice")))
                        .andExpect(status().isOk());
                assertEquals(1, resultados.count());
            } else {
                assertEquals(400, estadoConfirmacion);
                assertEquals("FINALIZADA", estado);
                assertEquals(0, resultados.count());
            }

        }
    }

    @Test
    void roscoHistoricoTerminadoSinResultadoNoSeReescribeNiSeInventa() throws Exception {
        String inicio = mvc.perform(post("/partidas/rosco").with(usuario("alice-id", "Alice")))
                .andReturn().getResponse().getContentAsString();
        String id = json.readTree(inicio).get("idPartida").asText();
        jdbc.update("update partida_rosco set estado_partida = 'COMPLETADA' where id_partida = ?", id);
        mvc.perform(post("/partidas/rosco/{id}/finalizar", id).with(usuario("alice-id", "Alice")))
                .andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));
        mvc.perform(post("/partidas/rosco/{id}/confirmar", id).with(usuario("alice-id", "Alice")))
                .andExpect(status().isBadRequest());
        assertEquals(0, resultados.count());
    }

    @Test
    void sinPreferredUsernameNoSeInventaNombreNiAvatar() throws Exception {
        var inicio = mvc.perform(post("/partidas/trivia/start")
                        .with(jwt().jwt(token -> token.subject("sin-nombre"))).param("cantidad", "1"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var partida = json.readTree(inicio);
        String body = json.writeValueAsString(java.util.Map.of(
                "idPartida", partida.get("idPartida").asText(),
                "idPregunta", partida.get("preguntaActual").get("idPregunta").asText(),
                "opcionSeleccionada", "Correcta", "tiempoRestante", 20));
        mvc.perform(post("/partidas/trivia/responder").with(jwt().jwt(token -> token.subject("sin-nombre")))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(post("/partidas/trivia/{id}/siguiente", partida.get("idPartida").asText())
                        .with(jwt().jwt(token -> token.subject("sin-nombre"))))
                .andExpect(status().isOk());
        mvc.perform(get("/ranking/top").with(jwt().jwt(token -> token.subject("sin-nombre"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topJugadores[0].username").doesNotExist())
                .andExpect(jsonPath("$.topJugadores[0].avatarUrl").doesNotExist())
                .andExpect(jsonPath("$.topJugadores[0].idUsuario").value("sin-nombre"));
    }
}
