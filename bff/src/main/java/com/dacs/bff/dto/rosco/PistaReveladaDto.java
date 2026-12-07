package com.dacs.bff.dto.rosco;

import java.util.List;

public record PistaReveladaDto(
        String letraPista,
        int posicion,
        List<String> letrasReveladas,
        int puntajePotencial
) {}
