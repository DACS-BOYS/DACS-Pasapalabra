package com.dacs.bff.dto.rosco;

public record ResultadoValidacionDto(
        boolean esCorrecta,
        String palabraSolucion,
        int puntosOtorgados,
        int nuevoPuntaje,
        String nuevoEstado,
        boolean partidaFinalizada,
        int tiempoRestante
) {}
