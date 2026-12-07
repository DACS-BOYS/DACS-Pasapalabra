package com.dacs.backend.player.service;

import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.model.ResultadoPartidaEntity;

public final class HistoricoResultados {
    private HistoricoResultados() {}

    public static boolean tieneAcumulado(PlayerProfileStatsEntity perfil) {
        return perfil != null && (perfil.getPartidasJugadas() != 0
                || perfil.getPartidasGanadas() != 0 || perfil.getPuntajeAcumulado() != 0);
    }

    public static boolean incluir(ResultadoPartidaEntity resultado, boolean tieneAcumulado) {
        return resultado.getIdPartida() != null || !tieneAcumulado;
    }
}
