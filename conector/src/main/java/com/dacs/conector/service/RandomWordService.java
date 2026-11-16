package com.dacs.conector.service;

import java.util.List;
import com.dacs.dtosComp.dto.PalabraDto;

public interface RandomWordService {
    PalabraDto obtenerPalabra();

    List<String> obtenerPalabras(int amount);
}