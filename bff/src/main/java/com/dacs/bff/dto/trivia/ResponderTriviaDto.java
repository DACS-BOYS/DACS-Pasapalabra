package com.dacs.bff.dto.trivia;

public record ResponderTriviaDto(
        String idPartida,
        String idPregunta,
        String opcionSeleccionada,
        int tiempoRestante
) {}
