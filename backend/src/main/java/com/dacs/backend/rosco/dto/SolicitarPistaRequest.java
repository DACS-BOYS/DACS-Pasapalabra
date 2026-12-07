package com.dacs.backend.rosco.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SolicitarPistaRequest(
        @NotBlank String idPartida,
        @NotBlank @Size(min = 1, max = 1) String letra) {
}
