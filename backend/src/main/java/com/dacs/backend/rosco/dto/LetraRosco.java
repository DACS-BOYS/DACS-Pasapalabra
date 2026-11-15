package com.dacs.backend.rosco.dto;

import com.dacs.backend.rosco.model.EstadoLetra;

public record LetraRosco(
                String letra,
                EstadoLetra estado,
                String definicion,
                int longitud) {
}
