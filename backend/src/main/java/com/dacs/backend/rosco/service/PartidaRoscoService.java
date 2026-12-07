package com.dacs.backend.rosco.service;

import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.ResultadoValidacionResponse;
import com.dacs.backend.rosco.dto.PistaReveladaResponse;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.model.ModalidadRosco;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;

public interface PartidaRoscoService {
    PartidaRosco iniciar(ModalidadRosco modalidad);

    PartidaRosco consultar(String idPartida);

    ResultadoValidacionResponse responder(ValidarRespuestaRequest request);

    PartidaRosco pasar(PasarLetraRequest request);

    PistaReveladaResponse pedirPista(SolicitarPistaRequest request);

    PartidaRosco finalizar(String idPartida);

    PartidaRosco confirmarResultado(String idPartida);

    PartidaRosco reanudar(String idPartida);

}
