package com.dacs.bff.service;

import com.dacs.bff.dto.trivia.PartidaTriviaDto;
import com.dacs.bff.dto.trivia.ResponderTriviaDto;
import com.dacs.bff.dto.trivia.ResultadoTriviaDto;

public interface TriviaService {
    PartidaTriviaDto iniciar(String categoria, String dificultad, int cantidad);
    ResultadoTriviaDto responder(ResponderTriviaDto request);
    PartidaTriviaDto avanzar(String idPartida);
    PartidaTriviaDto consultar(String idPartida);
    PartidaTriviaDto finalizar(String idPartida);
}
