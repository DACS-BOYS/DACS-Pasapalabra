package com.dacs.backend.trivia.dto;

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
