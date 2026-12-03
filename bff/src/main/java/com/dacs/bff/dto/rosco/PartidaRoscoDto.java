package com.dacs.bff.dto.rosco;

import java.util.List;

public record PartidaRoscoDto(
        String idPartida,
        int puntaje,
        int tiempoRestante,
        List<LetraRoscoDto> letras,
        int indiceActual,
        String estadoPartida
) {}
