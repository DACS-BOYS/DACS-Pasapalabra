package com.dacs.backend.player.service;

import com.dacs.backend.player.dto.UserStatsResponse;

public interface PlayerProfileStatsService {
    UserStatsResponse getStats(String idUsuario);
    UserStatsResponse registrarResultado(
            String idUsuario,
            int puntaje,
            boolean partidaGanada);
}
