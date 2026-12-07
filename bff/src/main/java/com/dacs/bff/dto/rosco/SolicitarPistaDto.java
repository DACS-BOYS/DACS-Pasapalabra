package com.dacs.bff.dto.rosco;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SolicitarPistaDto(
        @NotBlank String idPartida,
        @NotBlank @Size(min = 1, max = 1) String letra
) {}
