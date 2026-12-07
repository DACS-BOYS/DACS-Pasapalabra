package com.dacs.backend.rosco.dto;

import com.dacs.backend.rosco.model.EstadoLetra;
import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record LetraRosco(
                String letra,
                EstadoLetra estado,
                String definicion,
                int longitud,
                String[] letrasPista,
                Boolean pistaUsada,
                Integer puntosPotenciales) {
    public LetraRosco(String letra, EstadoLetra estado, String definicion, int longitud) {
        this(letra, estado, definicion, longitud, null, null, null);
    }
}
