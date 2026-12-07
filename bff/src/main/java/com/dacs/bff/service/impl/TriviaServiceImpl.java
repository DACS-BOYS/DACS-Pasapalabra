package com.dacs.bff.service.impl;

import com.dacs.bff.client.BackendRoscoClient;
import com.dacs.bff.dto.trivia.PartidaTriviaDto;
import com.dacs.bff.dto.trivia.ResponderTriviaDto;
import com.dacs.bff.dto.trivia.ResultadoTriviaDto;
import com.dacs.bff.service.TriviaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class TriviaServiceImpl implements TriviaService {
    private final BackendRoscoClient backend;

    @Override
    public PartidaTriviaDto iniciar(String categoria, String dificultad, int cantidad) {
        return map(backend.iniciarTrivia(categoria, dificultad, cantidad));
    }

    @Override
    public ResultadoTriviaDto responder(ResponderTriviaDto request) {
        var result = backend.responderTrivia(new BackendRoscoClient.BackendResponderTriviaDto(
                request.idPartida(),
                request.idPregunta(),
                request.opcionSeleccionada(),
                request.tiempoRestante()));
        return new ResultadoTriviaDto(
                result.esCorrecta(),
                result.opcionCorrecta(),
                result.puntosBase(),
                result.bonificacionTiempo(),
                result.puntosTotalesPregunta(),
                result.nuevoPuntajeAcumulado(),
                mapPregunta(result.siguientePregunta()),
                result.partidaFinalizada());
    }

    @Override
    public PartidaTriviaDto avanzar(String idPartida) {
        return map(backend.avanzarTrivia(idPartida));
    }

    @Override
    public PartidaTriviaDto consultar(String idPartida) {
        return map(backend.consultarTrivia(idPartida));
    }

    @Override
    public PartidaTriviaDto finalizar(String idPartida) {
        return map(backend.finalizarTrivia(idPartida));
    }

    private PartidaTriviaDto map(BackendRoscoClient.BackendPartidaTriviaDto dto) {
        return new PartidaTriviaDto(
                dto.idPartida(),
                dto.categoria(),
                dto.dificultad(),
                dto.puntaje(),
                mapPregunta(dto.preguntaActual()),
                dto.estadoPartida(),
                dto.totalPreguntas(),
                dto.preguntasAcertadas(),
                dto.preguntasErradas(),
                dto.preguntas() == null ? List.of() :
                        dto.preguntas().stream().map(this::mapPregunta).toList());
    }

    private PartidaTriviaDto.PreguntaTriviaDto mapPregunta(
            BackendRoscoClient.BackendPreguntaTriviaDto dto) {
        if (dto == null) return null;
        return new PartidaTriviaDto.PreguntaTriviaDto(
                dto.idPregunta(),
                dto.numero(),
                dto.totalPreguntas(),
                dto.categoria(),
                dto.dificultad(),
                dto.enunciado(),
                dto.opciones(),
                dto.opcionCorrecta(),
                dto.tiempoLimite());
    }
}
