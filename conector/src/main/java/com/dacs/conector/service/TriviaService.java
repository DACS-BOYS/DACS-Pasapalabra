package com.dacs.conector.service;

import com.dacs.conector.dto.TriviaDto;

public interface TriviaService {
    TriviaDto obtenerPreguntas(int amount, String category, String difficulty, String type);
}