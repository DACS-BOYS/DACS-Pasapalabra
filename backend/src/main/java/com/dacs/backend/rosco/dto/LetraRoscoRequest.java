package com.dacs.backend.rosco.dto;

import com.dacs.backend.rosco.model.PrefijoLetra;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record LetraRoscoRequest(
        @NotBlank @Size(min = 1, max = 1) String letra,
        @NotBlank @Size(max = 1000) String definicion,
        @NotBlank @Size(max = 255) String palabra,
        @NotNull PrefijoLetra prefijo) {
}
