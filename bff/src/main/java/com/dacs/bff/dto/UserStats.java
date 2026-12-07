package com.dacs.bff.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record UserStats(
        int partidasJugadas,
        int partidasGanadas,
        int puntajeAcumulado,
        Integer posicionRankingSemanal,
        Integer posicionRankingGlobal,
        boolean historicoEstimado
) {
}
