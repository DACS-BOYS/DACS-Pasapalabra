package com.dacs.backend.gamebank.dto;

import java.util.List;

public record GameBankDto(
        String roscoSource,
        String triviaSource,
        List<RoscoEntry> rosco,
        List<TriviaEntry> trivia,
        int roscoChanged,
        int triviaChanged,
        String warning
) {
    public record RoscoEntry(String letra, String palabra, String definicion) {}

    public record TriviaEntry(
            String idPregunta,
            String categoria,
            String dificultad,
            String enunciado,
            String opcionCorrecta,
            List<String> distractores
    ) {}
}
