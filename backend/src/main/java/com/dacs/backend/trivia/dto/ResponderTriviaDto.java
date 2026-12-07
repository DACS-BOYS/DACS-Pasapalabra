package com.dacs.backend.trivia.dto;

public record ResponderTriviaDto(
        String idPartida,
        String idPregunta,
        String opcionSeleccionada,
        int tiempoRestante
) {}
