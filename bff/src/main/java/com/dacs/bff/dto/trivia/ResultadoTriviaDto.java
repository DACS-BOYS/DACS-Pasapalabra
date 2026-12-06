package com.dacs.bff.dto.trivia;

public record ResultadoTriviaDto(
        boolean esCorrecta,
        String opcionCorrecta,
        int puntosBase,
        int bonificacionTiempo,
        int puntosTotalesPregunta,
        int nuevoPuntajeAcumulado,
        PartidaTriviaDto.PreguntaTriviaDto siguientePregunta,
        boolean partidaFinalizada
) {}
