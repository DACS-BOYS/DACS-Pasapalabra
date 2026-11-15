package com.dacs.backend.rosco.service;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.exception.ResourceNotFoundException;
import com.dacs.backend.exception.UpstreamServiceException;
import com.dacs.backend.rosco.client.RoscoWord;
import com.dacs.backend.rosco.client.RoscoWordsApiClient;
import com.dacs.backend.rosco.dto.LetraRosco;
import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.ResultadoValidacionResponse;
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
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(noRollbackFor = InvalidDataException.class)
public class PartidaRoscoServiceImpl implements PartidaRoscoService {
    private static final int DURACION_SEGUNDOS = 120;
    private static final int PUNTOS_CORRECTA = 100;
    private final PartidaRoscoRepository repository;
    private final Clock clock;
    private final RoscoWordsApiClient wordsApiClient;

    public PartidaRoscoServiceImpl(
            PartidaRoscoRepository repository,
            Clock clock,
            RoscoWordsApiClient wordsApiClient) {
        this.repository = repository;
        this.clock = clock;
        this.wordsApiClient = wordsApiClient;
    }

    @Override
    public PartidaRosco iniciar() {
        List<RoscoWord> palabras = wordsApiClient.obtenerPalabras();
        validarPalabras(palabras);
        Instant ahora = clock.instant();
        PartidaRoscoEntity partida = new PartidaRoscoEntity(
                UUID.randomUUID().toString(), ahora, EstadoPartida.EN_PROGRESO);

        for (int i = 0; i < palabras.size(); i++) {
            RoscoWord entrada = palabras.get(i);
            partida.addLetra(new LetraRoscoEntity(
                    normalizarInicial(entrada.word()),
                    entrada.definition(),
                    entrada.word(),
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

        boolean correcta = normalizar(request.respuesta()).equals(normalizar(letra.getPalabra()));
        EstadoLetra estado = correcta ? EstadoLetra.ACERTADA : EstadoLetra.ERRADA;
        letra.setEstado(estado);
        int puntos = correcta ? PUNTOS_CORRECTA : 0;
        partida.setPuntaje(partida.getPuntaje() + puntos);
        avanzar(partida, partida.getIndiceActual());
        repository.save(partida);

        return new ResultadoValidacionResponse(
                correcta,
                letra.getPalabra(),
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
    public PartidaRosco finalizar(String idPartida) {
        PartidaRoscoEntity partida = buscar(idPartida);
        actualizarTiempo(partida);
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO) {
            partida.setEstadoPartida(EstadoPartida.FINALIZADA);
        }
        return toDto(repository.save(partida), clock.instant());
    }

    private void validarPalabras(List<RoscoWord> palabras) {
        if (palabras == null || palabras.isEmpty()) {
            throw new UpstreamServiceException("La API de palabras del rosco devolvió una lista vacía");
        }
        for (RoscoWord palabra : palabras) {
            if (palabra == null
                    || palabra.word() == null || palabra.word().isBlank()
                    || palabra.definition() == null || palabra.definition().isBlank()
                    || palabra.word().codePointCount(0, palabra.word().length()) > 255
                    || palabra.definition().length() > 1000) {
                throw new UpstreamServiceException("La API de palabras del rosco devolvió una entrada inválida");
            }
            try {
                normalizarInicial(palabra.word());
            } catch (IllegalArgumentException ex) {
                throw new UpstreamServiceException("La API de palabras del rosco devolvió una entrada inválida", ex);
            }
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
                && Duration.between(partida.getIniciadaEn(), clock.instant())
                        .compareTo(Duration.ofSeconds(DURACION_SEGUNDOS)) >= 0) {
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

    private String normalizarInicial(String texto) {
        String palabra = texto.strip();
        if (palabra.isEmpty()) {
            throw new IllegalArgumentException("La palabra no tiene inicial");
        }
        int fin = Character.charCount(palabra.codePointAt(0));
        while (fin < palabra.length()) {
            int siguiente = palabra.codePointAt(fin);
            int tipo = Character.getType(siguiente);
            if (tipo != Character.NON_SPACING_MARK
                    && tipo != Character.COMBINING_SPACING_MARK
                    && tipo != Character.ENCLOSING_MARK) {
                break;
            }
            fin += Character.charCount(siguiente);
        }
        String inicial = Normalizer.normalize(palabra.substring(0, fin), Normalizer.Form.NFC)
                .toUpperCase(Locale.ROOT);
        if (inicial.equals("Ñ")) {
            return inicial;
        }
        String normalizada = Normalizer.normalize(inicial, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        if (normalizada.codePointCount(0, normalizada.length()) != 1
                || !Character.isLetter(normalizada.codePointAt(0))) {
            throw new IllegalArgumentException("La palabra no comienza con una inicial válida");
        }
        return normalizada;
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
                .map(letra -> new LetraRosco(
                        letra.getLetra(),
                        letra.getEstado(),
                        letra.getDefinicion(),
                        letra.getLongitud()))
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
