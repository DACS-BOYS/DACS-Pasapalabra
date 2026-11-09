package com.dacs.backend.rosco.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record IniciarPartidaRoscoRequest(
        @NotNull @Size(min = 25, max = 25) List<@Valid LetraRoscoRequest> letras) {
}
