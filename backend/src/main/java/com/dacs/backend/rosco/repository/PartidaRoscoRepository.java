package com.dacs.backend.rosco.repository;

import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.List;

public interface PartidaRoscoRepository extends JpaRepository<PartidaRoscoEntity, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PartidaRoscoEntity p where p.idPartida = :id")
    Optional<PartidaRoscoEntity> buscarConBloqueo(@Param("id") String id);

    @Query("select p.idPartida from PartidaRoscoEntity p where p.idUsuario is not null and (p.estadoPartida = com.dacs.backend.rosco.model.EstadoPartida.EN_PROGRESO or (p.estadoPartida = com.dacs.backend.rosco.model.EstadoPartida.COMPLETADA and p.revelacionIniciadaEn is not null))")
    List<String> buscarActivasConPropietario();
}
