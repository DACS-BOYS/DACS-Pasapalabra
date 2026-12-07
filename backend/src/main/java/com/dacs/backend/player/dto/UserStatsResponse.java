package com.dacs.backend.player.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record UserStatsResponse(
        int partidasJugadas,
        int partidasGanadas,
        int puntajeAcumulado,
        Integer posicionRankingSemanal,
        Integer posicionRankingGlobal,
        boolean historicoEstimado
) {
}
