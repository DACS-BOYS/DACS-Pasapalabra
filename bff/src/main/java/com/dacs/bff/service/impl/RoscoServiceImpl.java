package com.dacs.bff.service.impl;

import com.dacs.bff.client.BackendRoscoClient;
import com.dacs.bff.dto.rosco.*;
import com.dacs.bff.service.RoscoService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RoscoServiceImpl implements RoscoService {

    private final BackendRoscoClient backendRoscoClient;

    @Override
    public PartidaRoscoDto iniciar(String modalidad) {
        return mapPartida(backendRoscoClient.iniciar(modalidad));
    }

    @Override
    public PartidaRoscoDto consultar(String idPartida) {
        return mapPartida(backendRoscoClient.consultar(idPartida));
    }

    @Override
    public ResultadoValidacionDto responder(ValidarRespuestaDto request) {
        var backendResponse = backendRoscoClient.responder(
                new BackendRoscoClient.BackendValidarRespuestaDto(
                        request.idPartida(), request.letra(), request.respuesta()));
        return new ResultadoValidacionDto(
                backendResponse.esCorrecta(),
                backendResponse.esCorrecta() ? null : backendResponse.palabraSolucion(),
                backendResponse.puntosOtorgados(),
                backendResponse.nuevoPuntaje(),
                backendResponse.nuevoEstado(),
                backendResponse.partidaFinalizada(),
                backendResponse.tiempoRestante());
    }

    @Override
    public PartidaRoscoDto pasar(PasarLetraDto request) {
        return mapPartida(backendRoscoClient.pasar(
                new BackendRoscoClient.BackendPasarLetraDto(request.idPartida(), request.letra())));
    }

    @Override
    public PistaReveladaDto pedirPista(SolicitarPistaDto request) {
        var response = backendRoscoClient.pedirPista(
                new BackendRoscoClient.BackendSolicitarPistaDto(request.idPartida(), request.letra()));
        return new PistaReveladaDto(
                response.letraPista(),
                response.posicion(),
                response.letrasReveladas(),
                response.puntajePotencial());
    }

    @Override
    public PartidaRoscoDto finalizar(String idPartida) {
        return mapPartida(backendRoscoClient.finalizar(idPartida));
    }

    @Override
    public PartidaRoscoDto confirmarResultado(String idPartida) {
        return mapPartida(backendRoscoClient.confirmarResultado(idPartida));
    }

    @Override
    public PartidaRoscoDto reanudar(String idPartida) {
        return mapPartida(backendRoscoClient.reanudar(idPartida));
    }

    private PartidaRoscoDto mapPartida(BackendRoscoClient.BackendPartidaRoscoDto partida) {
        List<LetraRoscoDto> letras = partida.letras() == null
                ? List.of()
                : partida.letras().stream().map(letra -> new LetraRoscoDto(
                        letra.letra(),
                        letra.estado(),
                        letra.definicion(),
                        letra.longitud(),
                        "EMPIEZA_CON",
                        letra.letrasPista(),
                        letra.pistaUsada(),
                        letra.puntosPotenciales()))
                .collect(Collectors.toList());

        String estadoPartida = partida.estadoPartida();

        return new PartidaRoscoDto(
                partida.idPartida(),
                partida.puntaje(),
                partida.tiempoRestante(),
                letras,
                partida.indiceActual(),
                estadoPartida);
    }
}
