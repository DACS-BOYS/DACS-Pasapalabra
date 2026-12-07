package com.dacs.bff.dto.rosco;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ValidarRespuestaDto(
        @NotBlank String idPartida,
        @NotBlank @Size(min = 1, max = 1) String letra,
        @NotNull @Size(max = 255) String respuesta,
        boolean conPista
) {}
