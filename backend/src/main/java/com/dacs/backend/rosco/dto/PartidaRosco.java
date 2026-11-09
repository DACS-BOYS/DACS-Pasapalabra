package com.dacs.backend.rosco.dto;

import com.dacs.backend.rosco.model.EstadoPartida;

import java.util.List;

public record PartidaRosco(
        String idPartida,
        int puntaje,
        int tiempoRestante,
        List<LetraRosco> letras,
        int indiceActual,
        EstadoPartida estadoPartida) {
}
