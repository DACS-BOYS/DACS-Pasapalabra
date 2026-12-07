package com.dacs.bff.service;

import com.dacs.bff.dto.rosco.*;

public interface RoscoService {
    PartidaRoscoDto iniciar(String modalidad);
    PartidaRoscoDto consultar(String idPartida);
    ResultadoValidacionDto responder(ValidarRespuestaDto request);
    PartidaRoscoDto pasar(PasarLetraDto request);
    PistaReveladaDto pedirPista(SolicitarPistaDto request);
    PartidaRoscoDto finalizar(String idPartida);
    PartidaRoscoDto confirmarResultado(String idPartida);
    PartidaRoscoDto reanudar(String idPartida);
}
