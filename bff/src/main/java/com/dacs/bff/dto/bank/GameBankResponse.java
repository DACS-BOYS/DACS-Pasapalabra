package com.dacs.bff.dto.bank;

import java.util.List;

public record GameBankResponse(
        String roscoSource,
        String triviaSource,
        List<RoscoBankEntry> rosco,
        List<TriviaBankEntry> trivia,
        int roscoChanged,
        int triviaChanged,
        String warning
) {
    public record RoscoBankEntry(String letra, String palabra, String definicion) {}

    public record TriviaBankEntry(
            String idPregunta,
            String categoria,
            String dificultad,
            String enunciado,
            String opcionCorrecta,
            List<String> distractores
    ) {}
}
