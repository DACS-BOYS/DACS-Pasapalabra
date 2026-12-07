package com.dacs.bff.dto.ranking;

import java.time.Instant;

public record RankingEntry(int posicion, String idUsuario, String username, String avatarUrl,
        String avatarSet, String modoJuego, long puntaje, long aciertos, long totalPreguntas,
        Instant fechaRegistro, boolean historicoEstimado) {}
