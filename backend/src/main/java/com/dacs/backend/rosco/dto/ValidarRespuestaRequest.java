package com.dacs.backend.rosco.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ValidarRespuestaRequest(
        @NotBlank String idPartida,
        @NotBlank @Size(min = 1, max = 1) String letra,
        @NotBlank @Size(max = 255) String respuesta,
        @NotNull Boolean conPista) {
}
