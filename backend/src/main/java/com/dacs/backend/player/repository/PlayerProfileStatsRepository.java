package com.dacs.backend.player.repository;

import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlayerProfileStatsRepository extends JpaRepository<PlayerProfileStatsEntity, String> {
    List<PlayerProfileStatsEntity> findAllByOrderByPuntajeAcumuladoDesc();
}
