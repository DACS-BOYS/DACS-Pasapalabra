package com.dacs.backend.trivia;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.trivia.model.TriviaBankEntity;
import com.dacs.backend.TestIdentity;
import com.dacs.backend.trivia.repository.TriviaBankRepository;
import com.dacs.backend.trivia.repository.PartidaTriviaRepository;
import com.dacs.backend.trivia.service.TriviaService;
import com.dacs.backend.trivia.dto.ResponderTriviaDto;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@ActiveProfiles("test")
class PartidaTriviaIntegrationTest {
    @Autowired
    private TriviaService service;
    @Autowired
    private TriviaBankRepository bankRepository;
    @Autowired
    private PartidaTriviaRepository partidaRepository;
    @Autowired
    private ResultadoPartidaRepository resultadoRepository;

    @BeforeEach
    void limpiar() {
        TestIdentity.set("test");
        partidaRepository.deleteAll();
        bankRepository.deleteAll();
        bankRepository.save(new TriviaBankEntity(
                "TRV-TEST",
                "CIENCIA",
                "FACIL",
                "¿Cuál es el gas más abundante?",
                "Nitrógeno",
                List.of("Oxígeno", "Hidrógeno", "Helio")));
    }

    @Test
    void persisteYRecuperaUnaPartidaTrivia() {
        var partida = service.iniciar("CIENCIA", "FACIL", 1);
        assertNotNull(partida.idPartida());
        assertEquals(1, partida.totalPreguntas());
        assertEquals(1, partidaRepository.count());

        var recuperada = service.consultar(partida.idPartida());
        assertEquals(partida.idPartida(), recuperada.idPartida());
    }

    @Test
    void persisteRespuestaYAvanzaLaPartida() {
        var partida = service.iniciar("CIENCIA", "FACIL", 1);
        var resultado = service.responder(new ResponderTriviaDto(
                partida.idPartida(),
                partida.preguntaActual().idPregunta(),
                "Nitrógeno",
                20));

        assertEquals(true, resultado.esCorrecta());
        org.junit.jupiter.api.Assertions.assertTrue(resultado.puntosTotalesPregunta() >= 195
                && resultado.puntosTotalesPregunta() <= 200);
        assertEquals(true, resultado.partidaFinalizada());
        assertEquals("COMPLETADA", service.consultar(partida.idPartida()).estadoPartida());
        assertEquals("COMPLETADA", service.avanzar(partida.idPartida()).estadoPartida());
    }

    @Test
    void abandonoIncompletoRegistraCeroYEsIdempotenteSinCrearResultado() {
        var partida = service.iniciar("CIENCIA", "FACIL", 1);

        var abandonada = service.finalizar(partida.idPartida());
        var reiterada = service.finalizar(partida.idPartida());
        assertThrows(InvalidDataException.class,
                () -> service.responder(new ResponderTriviaDto(
                        partida.idPartida(), partida.preguntaActual().idPregunta(), "Nitrógeno", 20)));

        assertEquals("ABANDONADA", abandonada.estadoPartida());
        assertEquals(0, abandonada.puntaje());
        assertEquals("ABANDONADA", reiterada.estadoPartida());
        assertEquals(0, reiterada.puntaje());
        assertEquals("ABANDONADA", service.consultar(partida.idPartida()).estadoPartida());
        assertEquals(0, service.consultar(partida.idPartida()).puntaje());
        assertFalse(resultadoRepository.existsByIdPartida(partida.idPartida()));
    }

    @Test
    void salirTrasCompletarLaUltimaPreguntaConservaElPuntajeRegistrado() {
        var partida = service.iniciar("CIENCIA", "FACIL", 1);
        service.responder(new ResponderTriviaDto(
                partida.idPartida(), partida.preguntaActual().idPregunta(), "Nitrógeno", 20));
        int puntajeFinal = service.consultar(partida.idPartida()).puntaje();

        var reiterada = service.finalizar(partida.idPartida());
        var segundaReiterada = service.finalizar(partida.idPartida());

        assertTrue(puntajeFinal > 0);
        assertEquals("COMPLETADA", reiterada.estadoPartida());
        assertEquals(puntajeFinal, reiterada.puntaje());
        assertEquals("COMPLETADA", segundaReiterada.estadoPartida());
        assertEquals(puntajeFinal, segundaReiterada.puntaje());
        assertTrue(resultadoRepository.existsByIdPartida(partida.idPartida()));
        assertEquals(1, resultadoRepository.findAllByIdPartida(partida.idPartida()).size());
    }
}
