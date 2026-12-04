package com.dacs.backend.player.repository;

import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerProfileStatsRepository extends JpaRepository<PlayerProfileStatsEntity, String> {
}
