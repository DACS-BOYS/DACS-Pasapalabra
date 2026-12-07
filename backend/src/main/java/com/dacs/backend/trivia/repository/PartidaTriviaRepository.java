package com.dacs.backend.trivia.repository;

import com.dacs.backend.trivia.model.PartidaTriviaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.List;

public interface PartidaTriviaRepository extends JpaRepository<PartidaTriviaEntity, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PartidaTriviaEntity p where p.idPartida = :id")
    Optional<PartidaTriviaEntity> buscarConBloqueo(@Param("id") String id);

    @Query("select p.idPartida from PartidaTriviaEntity p where p.estadoPartida = com.dacs.backend.trivia.model.EstadoTrivia.EN_PROGRESO and p.idUsuario is not null and p.preguntaIniciadaEn is not null")
    List<String> buscarActivasConPropietario();
}
