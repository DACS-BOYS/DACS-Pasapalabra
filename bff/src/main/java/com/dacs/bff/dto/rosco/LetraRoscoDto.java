package com.dacs.bff.dto.rosco;

import java.util.List;

public record LetraRoscoDto(
        String letra,
        String estado,
        String definicion,
        int longitud,
        String prefijo,
        List<String> letrasPista,
        Boolean pistaUsada,
        Integer puntosPotenciales
) {}
