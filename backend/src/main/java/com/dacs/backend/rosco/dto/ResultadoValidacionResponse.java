package com.dacs.backend.rosco.dto;

import com.dacs.backend.rosco.model.EstadoLetra;

public record ResultadoValidacionResponse(
        boolean esCorrecta,
        String palabraSolucion,
        int puntosOtorgados,
        int nuevoPuntaje,
        EstadoLetra nuevoEstado,
        boolean partidaFinalizada,
        int tiempoRestante) {
}
