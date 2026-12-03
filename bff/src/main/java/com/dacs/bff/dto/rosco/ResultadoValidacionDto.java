package com.dacs.bff.dto.rosco;

public record ResultadoValidacionDto(
        boolean esCorrecta,
        int puntosOtorgados,
        int nuevoPuntaje,
        String nuevoEstado,
        boolean partidaFinalizada
) {}
