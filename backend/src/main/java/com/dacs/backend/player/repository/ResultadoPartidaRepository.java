package com.dacs.backend.player.repository;

import com.dacs.backend.player.model.ResultadoPartidaEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface ResultadoPartidaRepository extends JpaRepository<ResultadoPartidaEntity, Long> {
    List<ResultadoPartidaEntity> findByJugadaEnAfter(Instant fecha);
    List<ResultadoPartidaEntity> findByJugadaEnBetween(Instant desde, Instant hasta);
    List<ResultadoPartidaEntity> findByJugadaEnLessThanEqual(Instant hasta);
    boolean existsByIdPartida(String idPartida);
    List<ResultadoPartidaEntity> findAllByIdPartida(String idPartida);
    List<ResultadoPartidaEntity> findByIdUsuario(String idUsuario);
}
