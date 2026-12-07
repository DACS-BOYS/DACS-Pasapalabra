package com.dacs.backend.player.repository;

import com.dacs.backend.player.model.PlayerIdentityEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;

public interface PlayerIdentityRepository extends JpaRepository<PlayerIdentityEntity, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PlayerIdentityEntity p where p.idUsuario = :id")
    Optional<PlayerIdentityEntity> buscarConBloqueo(@Param("id") String id);
}
