package com.dacs.backend.player.service;

import com.dacs.backend.player.model.ResultadoPartidaEntity;
import com.dacs.backend.player.model.ResultadoPartidaEntity.ModoJuego;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class ResultadoPartidaService {
    private final ResultadoPartidaRepository repository;

    public ResultadoPartidaService(ResultadoPartidaRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void registrar(String idPartida, String idUsuario, String username, ModoJuego modo,
            int puntaje, int aciertos, int total, boolean ganada, Instant finalizadaEn) {
        if (!repository.existsByIdPartida(idPartida)) {
            repository.save(new ResultadoPartidaEntity(idPartida, idUsuario, username, modo,
                    puntaje, aciertos, total, ganada, finalizadaEn));
        }

    }

    @Transactional(propagation = Propagation.MANDATORY, readOnly = true)
    public boolean existe(String idPartida) {
        return repository.existsByIdPartida(idPartida);
    }
}
