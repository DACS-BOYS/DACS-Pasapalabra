package com.dacs.backend.rosco.service;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.exception.ResourceNotFoundException;
import com.dacs.backend.rosco.dto.IniciarPartidaRoscoRequest;
import com.dacs.backend.rosco.dto.LetraRosco;
import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.PistaReveladaResponse;
import com.dacs.backend.rosco.dto.ResultadoValidacionResponse;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.LetraRoscoEntity;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(noRollbackFor = InvalidDataException.class)
public class PartidaRoscoServiceImpl implements PartidaRoscoService {
    private static final int DURACION_SEGUNDOS = 120;
    private static final int PUNTOS_CORRECTA = 100;
    private static final int PUNTOS_CON_PISTA = 50;
    private static final List<String> LETRAS_ROSCO = List.of(
            "A", "B", "C", "D", "E", "F", "G", "H", "I", "J",
            "L", "M", "N", "Ñ", "O", "P", "Q", "R", "S", "T",
            "U", "V", "X", "Y", "Z");

    private final PartidaRoscoRepository repository;
    private final Clock clock;

    public PartidaRoscoServiceImpl(PartidaRoscoRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    @Override
    public PartidaRosco iniciar(IniciarPartidaRoscoRequest request) {
        validarAlfabeto(request);
        Instant ahora = clock.instant();
        PartidaRoscoEntity partida = new PartidaRoscoEntity(
                UUID.randomUUID().toString(), ahora, EstadoPartida.EN_PROGRESO);

        for (int i = 0; i < LETRAS_ROSCO.size(); i++) {
            var entrada = request.letras().get(i);
            partida.addLetra(new LetraRoscoEntity(
                    entrada.letra().strip().toUpperCase(Locale.ROOT),
                    entrada.definicion().strip(),
                    entrada.palabra().strip(),
                    entrada.prefijo(),
                    i == 0 ? EstadoLetra.ACTUAL : EstadoLetra.PENDIENTE,
                    i));
        }
        partida.setIndiceActual(0);
        return toDto(repository.save(partida), ahora);
    }

    @Override
    public PartidaRosco consultar(String idPartida) {
        PartidaRoscoEntity partida = buscar(idPartida);
        actualizarTiempo(partida);
        return toDto(repository.save(partida), clock.instant());
    }

    @Override
    public ResultadoValidacionResponse responder(ValidarRespuestaRequest request) {
        PartidaRoscoEntity partida = buscar(request.idPartida());
        asegurarEnProgreso(partida);
        LetraRoscoEntity letra = validarLetraActual(partida, request.letra());
        if (request.conPista() != letra.isPistaUsada()) {
            throw new InvalidDataException("El indicador conPista no coincide con la pista solicitada");
        }

        boolean correcta = normalizar(request.respuesta()).equals(normalizar(letra.getRespuestaCorrecta()));
        EstadoLetra estado = correcta ? EstadoLetra.ACERTADA : EstadoLetra.ERRADA;
        letra.setEstado(estado);
        int puntos = correcta ? (letra.isPistaUsada() ? PUNTOS_CON_PISTA : PUNTOS_CORRECTA) : 0;
        partida.setPuntaje(partida.getPuntaje() + puntos);
        avanzar(partida, partida.getIndiceActual());
        repository.save(partida);

        return new ResultadoValidacionResponse(
                correcta,
                letra.getRespuestaCorrecta(),
                puntos,
                partida.getPuntaje(),
                estado,
                partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO);
    }

    @Override
    public PartidaRosco pasar(PasarLetraRequest request) {
        PartidaRoscoEntity partida = buscar(request.idPartida());
        asegurarEnProgreso(partida);
        LetraRoscoEntity letra = validarLetraActual(partida, request.letra());
        letra.setEstado(EstadoLetra.PASADA);
        letra.setVecesPasada(letra.getVecesPasada() + 1);
        avanzar(partida, partida.getIndiceActual());
        return toDto(repository.save(partida), clock.instant());
    }

    @Override
    public PistaReveladaResponse pedirPista(SolicitarPistaRequest request) {
        PartidaRoscoEntity partida = buscar(request.idPartida());
        asegurarEnProgreso(partida);
        LetraRoscoEntity letra = validarLetraActual(partida, request.letra());
        if (letra.isPistaUsada()) {
            throw new InvalidDataException("Ya se solicitó una pista para esta respuesta");
        }

        String respuesta = letra.getRespuestaCorrecta();
        int posicion = primerIndiceRevelable(respuesta);
        if (posicion < 0) {
            throw new InvalidDataException("No hay letras disponibles para revelar");
        }
        letra.setPistaUsada(true);
        letra.setPosicionPista(posicion);
        repository.save(partida);
        String revelada = new String(Character.toChars(respuesta.codePointAt(respuesta.offsetByCodePoints(0, posicion))));
        return new PistaReveladaResponse(revelada, posicion, List.of(revelada), PUNTOS_CON_PISTA);
    }

    @Override
    public PartidaRosco finalizar(String idPartida) {
        PartidaRoscoEntity partida = buscar(idPartida);
        actualizarTiempo(partida);
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO) {
            partida.setEstadoPartida(EstadoPartida.FINALIZADA);
        }
        return toDto(repository.save(partida), clock.instant());
    }

    private void validarAlfabeto(IniciarPartidaRoscoRequest request) {
        if (request == null || request.letras() == null || request.letras().size() != LETRAS_ROSCO.size()) {
            throw new InvalidDataException("El rosco debe contener exactamente 25 letras");
        }
        List<String> proporcionadas = request.letras().stream()
                .map(entrada -> entrada == null || entrada.letra() == null
                        ? ""
                        : entrada.letra().strip().toUpperCase(Locale.ROOT))
                .toList();
        if (!proporcionadas.equals(LETRAS_ROSCO)) {
            throw new InvalidDataException("Las letras deben respetar el alfabeto canónico del rosco");
        }
    }

    private PartidaRoscoEntity buscar(String idPartida) {
        return repository.findById(idPartida)
                .orElseThrow(() -> new ResourceNotFoundException("No existe la partida " + idPartida));
    }

    private void asegurarEnProgreso(PartidaRoscoEntity partida) {
        actualizarTiempo(partida);
        if (partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO) {
            repository.save(partida);
            throw new InvalidDataException("La partida ya finalizó y no admite más acciones");
        }
    }

    private void actualizarTiempo(PartidaRoscoEntity partida) {
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO
                && Duration.between(partida.getIniciadaEn(), clock.instant()).compareTo(Duration.ofSeconds(DURACION_SEGUNDOS)) >= 0) {
            partida.setEstadoPartida(EstadoPartida.TIEMPO_AGOTADO);
            partida.setIndiceActual(-1);
        }
    }

    private LetraRoscoEntity validarLetraActual(PartidaRoscoEntity partida, String letraSolicitada) {
        if (partida.getIndiceActual() < 0 || partida.getIndiceActual() >= partida.getLetras().size()) {
            throw new InvalidDataException("La partida no tiene una letra activa");
        }
        LetraRoscoEntity actual = partida.getLetras().get(partida.getIndiceActual());
        if (!actual.getLetra().equalsIgnoreCase(letraSolicitada.strip())) {
            throw new InvalidDataException("La letra solicitada no es la letra actual del rosco");
        }
        return actual;
    }

    private void avanzar(PartidaRoscoEntity partida, int indiceAnterior) {
        List<LetraRoscoEntity> letras = partida.getLetras();
        int siguiente = buscarSiguiente(letras, indiceAnterior, EstadoLetra.PENDIENTE, 0);
        if (siguiente < 0) {
            siguiente = buscarSiguiente(letras, indiceAnterior, EstadoLetra.PASADA, 1);
        }
        if (siguiente < 0) {
            partida.setEstadoPartida(EstadoPartida.COMPLETADA);
            partida.setIndiceActual(-1);
            return;
        }
        partida.setIndiceActual(siguiente);
        letras.get(siguiente).setEstado(EstadoLetra.ACTUAL);
    }

    private int buscarSiguiente(List<LetraRoscoEntity> letras, int desde, EstadoLetra estado, int pasadasRequeridas) {
        for (int desplazamiento = 1; desplazamiento <= letras.size(); desplazamiento++) {
            int indice = (desde + desplazamiento) % letras.size();
            LetraRoscoEntity candidata = letras.get(indice);
            if (candidata.getEstado() == estado
                    && (estado != EstadoLetra.PASADA || candidata.getVecesPasada() == pasadasRequeridas)) {
                return indice;
            }
        }
        return -1;
    }

    private int primerIndiceRevelable(String respuesta) {
        for (int i = 0; i < respuesta.codePointCount(0, respuesta.length()); i++) {
            int offset = respuesta.offsetByCodePoints(0, i);
            if (!Character.isWhitespace(respuesta.codePointAt(offset))) {
                return i;
            }
        }
        return -1;
    }

    private String normalizar(String texto) {
        String sinAcentos = Normalizer.normalize(texto.strip(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
        return sinAcentos.replaceAll("\\s+", " ").toUpperCase(Locale.ROOT);
    }

    private PartidaRosco toDto(PartidaRoscoEntity partida, Instant ahora) {
        int segundosRestantes = 0;
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO) {
            long nanosTranscurridos = Math.max(0, Duration.between(partida.getIniciadaEn(), ahora).toNanos());
            long nanosRestantes = Math.max(0, Duration.ofSeconds(DURACION_SEGUNDOS).toNanos() - nanosTranscurridos);
            segundosRestantes = (int) ((nanosRestantes + 999_999_999L) / 1_000_000_000L);
        }

        List<LetraRosco> letras = partida.getLetras().stream()
                .map(letra -> {
                    List<String> letrasPista = new ArrayList<>(java.util.Collections.nCopies(letra.getLongitud(), null));
                    if (letra.getPosicionPista() != null) {
                        String respuesta = letra.getRespuestaCorrecta();
                        int offset = respuesta.offsetByCodePoints(0, letra.getPosicionPista());
                        letrasPista.set(letra.getPosicionPista(),
                                new String(Character.toChars(respuesta.codePointAt(offset))));
                    }
                    return new LetraRosco(
                            letra.getLetra(),
                            letra.getEstado(),
                            letra.getDefinicion(),
                            letra.getLongitud(),
                            letra.getPrefijo(),
                            letrasPista,
                            letra.isPistaUsada(),
                            letra.isPistaUsada() ? PUNTOS_CON_PISTA : PUNTOS_CORRECTA);
                })
                .toList();
        return new PartidaRosco(
                partida.getIdPartida(),
                partida.getPuntaje(),
                segundosRestantes,
                letras,
                partida.getIndiceActual(),
                partida.getEstadoPartida());
    }
}
