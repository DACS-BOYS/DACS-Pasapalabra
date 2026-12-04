package com.dacs.backend.player.service;

import com.dacs.backend.exception.ResourceNotFoundException;
import com.dacs.backend.player.dto.UserStatsResponse;
import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class PlayerProfileStatsServiceImpl implements PlayerProfileStatsService {

    private final PlayerProfileStatsRepository repository;

    public PlayerProfileStatsServiceImpl(PlayerProfileStatsRepository repository) {
        this.repository = repository;
    }

    @Override
    public UserStatsResponse getStats(String idUsuario) {
        PlayerProfileStatsEntity profile = repository.findById(idUsuario)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No existen estadísticas para el usuario " + idUsuario));

        return new UserStatsResponse(
                profile.getPartidasJugadas(),
                profile.getPartidasGanadas(),
                profile.getPuntajeAcumulado(),
                profile.getPosicionRankingSemanal(),
                profile.getPosicionRankingGlobal());
    }
}
