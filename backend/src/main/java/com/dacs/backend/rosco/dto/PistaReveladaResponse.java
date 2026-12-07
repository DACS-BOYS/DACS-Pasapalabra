package com.dacs.backend.rosco.dto;

import java.util.List;

public record PistaReveladaResponse(
        String letraPista,
        int posicion,
        List<String> letrasReveladas,
        int puntajePotencial) {
}
