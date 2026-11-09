package com.dacs.backend.rosco.dto;

import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.PrefijoLetra;

import java.util.List;

public record LetraRosco(
        String letra,
        EstadoLetra estado,
        String definicion,
        int longitud,
        PrefijoLetra prefijo,
        List<String> letrasPista,
        boolean pistaUsada,
        int puntosPotenciales) {
}
