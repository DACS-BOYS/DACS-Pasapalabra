package com.dacs.backend.trivia.service;

import com.dacs.backend.trivia.dto.PartidaTriviaDto;
import com.dacs.backend.trivia.dto.ResponderTriviaDto;
import com.dacs.backend.trivia.dto.ResultadoTriviaDto;

public interface TriviaService {
    PartidaTriviaDto iniciar(String categoria, String dificultad, int cantidad);
    ResultadoTriviaDto responder(ResponderTriviaDto request);
    PartidaTriviaDto avanzar(String idPartida);
    PartidaTriviaDto consultar(String idPartida);
    PartidaTriviaDto finalizar(String idPartida);
}
