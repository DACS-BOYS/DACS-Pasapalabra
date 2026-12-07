package com.dacs.bff.service;

import com.dacs.bff.client.BackendRoscoClient;
import com.dacs.bff.service.impl.RoscoServiceImpl;
import com.dacs.bff.dto.rosco.ValidarRespuestaDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RoscoServiceImplTest {

    private BackendRoscoClient backendRoscoClient;
    private RoscoServiceImpl service;

    @BeforeEach
    void setUp() {
        backendRoscoClient = mock(BackendRoscoClient.class);
        service = new RoscoServiceImpl(backendRoscoClient);
    }

    @Test
    void shouldMapFinalizedStateAndDefaultPrefix() {
        when(backendRoscoClient.consultar("partida-1")).thenReturn(
                new BackendRoscoClient.BackendPartidaRoscoDto(
                        "partida-1",
                        100,
                        10,
                        List.of(new BackendRoscoClient.BackendLetraRoscoDto(
                                "A", "ACERTADA", "Definición", 5, null, false, 50)),
                        0,
                        "FINALIZADA"));

        var result = service.consultar("partida-1");

        assertEquals("FINALIZADA", result.estadoPartida());
        assertEquals("EMPIEZA_CON", result.letras().getFirst().prefijo());
    }

    @Test
    void shouldForwardReducedModalityToBackendUnchanged() {
        when(backendRoscoClient.iniciar("REDUCIDO")).thenReturn(
                new BackendRoscoClient.BackendPartidaRoscoDto(
                        "partida-reducida",
                        0,
                        120,
                        List.of(),
                        0,
                        "EN_PROGRESO"));

        var result = service.iniciar("REDUCIDO");

        verify(backendRoscoClient).iniciar("REDUCIDO");
        assertEquals("partida-reducida", result.idPartida());
        assertEquals("EN_PROGRESO", result.estadoPartida());
    }

    @Test
    void forwardsSolutionOnlyForIncorrectAnswers() {
        var request = new ValidarRespuestaDto("id", "A", "mal", false);
        var backendRequest = new BackendRoscoClient.BackendValidarRespuestaDto("id", "A", "mal");
        when(backendRoscoClient.responder(backendRequest)).thenReturn(
                new BackendRoscoClient.BackendResultadoValidacionDto(false, "SERVIDOR", 0, 0, "ERRADA", false, 80));
        var result = service.responder(request);
        assertEquals("SERVIDOR", result.palabraSolucion());
        assertEquals(80, result.tiempoRestante());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   "})
    void forwardsBlankAnswerToBackendUnchanged(String respuesta) {
        var backendRequest = new BackendRoscoClient.BackendValidarRespuestaDto("id", "A", respuesta);
        when(backendRoscoClient.responder(backendRequest)).thenReturn(
                new BackendRoscoClient.BackendResultadoValidacionDto(false, "SERVIDOR", 0, 0, "ERRADA", false, 80));
        var result = service.responder(new ValidarRespuestaDto("id", "A", respuesta, false));
        verify(backendRoscoClient).responder(backendRequest);
        assertEquals("SERVIDOR", result.palabraSolucion());
    }
}
