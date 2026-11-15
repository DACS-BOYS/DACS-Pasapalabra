package com.dacs.backend.rosco.service;

import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.ResultadoValidacionResponse;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;

public interface PartidaRoscoService {
    PartidaRosco iniciar();

    PartidaRosco consultar(String idPartida);

    ResultadoValidacionResponse responder(ValidarRespuestaRequest request);

    PartidaRosco pasar(PasarLetraRequest request);

    PartidaRosco finalizar(String idPartida);
}
