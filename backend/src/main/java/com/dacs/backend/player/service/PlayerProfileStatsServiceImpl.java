package com.dacs.backend.player.service;

import com.dacs.backend.player.dto.UserStatsResponse;
import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;

@Service
@Transactional
public class PlayerProfileStatsServiceImpl implements PlayerProfileStatsService {

    private final PlayerProfileStatsRepository repository;
    private final ResultadoPartidaRepository resultados;
    private final Clock clock;

    public PlayerProfileStatsServiceImpl(PlayerProfileStatsRepository repository, ResultadoPartidaRepository resultados, Clock clock) {
        this.repository = repository;
        this.resultados = resultados;
        this.clock = clock;
    }

    @Override
    public UserStatsResponse getStats(String idUsuario) {
        PlayerProfileStatsEntity profile = repository.findById(idUsuario)
                .orElseGet(() -> repository.save(new PlayerProfileStatsEntity(
                        idUsuario,
                        0,
                        0,
                        0,
                        null,
                        null)));

        boolean tieneAcumulado = HistoricoResultados.tieneAcumulado(profile);
        var ahora = clock.instant();
        var todos = resultados.findByIdUsuario(idUsuario).stream()
                .filter(r -> !r.getJugadaEn().isAfter(ahora)).toList();
        var partidas = todos.stream().filter(r -> HistoricoResultados.incluir(r, tieneAcumulado)).toList();
        boolean estimado = todos.stream().anyMatch(r -> r.getIdPartida() == null
                && (tieneAcumulado || r.getGanada() == null));
        return new UserStatsResponse(
                profile.getPartidasJugadas() + partidas.size(),
                profile.getPartidasGanadas() + (int) partidas.stream().filter(r -> Boolean.TRUE.equals(r.getGanada())).count(),
                profile.getPuntajeAcumulado() + partidas.stream().mapToInt(r -> r.getPuntaje()).sum(),
                null,
                null,
                estimado);
    }

}
