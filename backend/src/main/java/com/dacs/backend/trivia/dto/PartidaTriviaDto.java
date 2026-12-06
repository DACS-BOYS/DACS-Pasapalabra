package com.dacs.backend.trivia.dto;

import java.util.List;

public record PartidaTriviaDto(
        String idPartida,
        String categoria,
        String dificultad,
        int puntaje,
        PreguntaTriviaDto preguntaActual,
        String estadoPartida,
        int totalPreguntas,
        int preguntasAcertadas,
        int preguntasErradas,
        List<PreguntaTriviaDto> preguntas
) {
    public record PreguntaTriviaDto(
            String idPregunta,
            int numero,
            int totalPreguntas,
            String categoria,
            String dificultad,
            String enunciado,
            List<String> opciones,
            String opcionCorrecta,
            int tiempoLimite
    ) {}
}
