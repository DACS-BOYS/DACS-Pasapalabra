package com.dacs.bff.dto.ranking;

import java.util.List;

public record RankingResponse(String periodo, String modoJuego, int totalJugadores,
        List<RankingEntry> topJugadores, RankingEntry posicionUsuarioActual, boolean historicoEstimado) {}
