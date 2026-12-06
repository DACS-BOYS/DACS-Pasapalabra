package com.dacs.backend.rosco.service;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.exception.ResourceNotFoundException;
import com.dacs.backend.rosco.dto.LetraRosco;
import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.ResultadoValidacionResponse;
import com.dacs.backend.rosco.dto.PistaReveladaResponse;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.LetraRoscoEntity;
import com.dacs.backend.rosco.model.ModalidadRosco;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.gamebank.repository.RoscoBankRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.UUID;

@Service
@Transactional(noRollbackFor = InvalidDataException.class)
public class PartidaRoscoServiceImpl implements PartidaRoscoService {
    private static final int SEGUNDOS_POR_LETRA = 6;
    private static final int PISTAS_MAXIMAS = 3;
    private static final int PUNTOS_CORRECTA = 100;
    private static final int PUNTOS_CON_PISTA = 50;
    private final PartidaRoscoRepository repository;
    private final Clock clock;
    private final Random random = new Random();
    private final RoscoBankRepository roscoBankRepository;

    public PartidaRoscoServiceImpl(
            PartidaRoscoRepository repository,
            Clock clock,
            RoscoBankRepository roscoBankRepository) {
        this.repository = repository;
        this.clock = clock;
        this.roscoBankRepository = roscoBankRepository;
    }

    @Override
    public PartidaRosco iniciar(ModalidadRosco modalidad) {
        if (modalidad == null) {
            modalidad = ModalidadRosco.COMPLETO;
        }
        Instant ahora = clock.instant();
        List<BancoPalabrasRosco.Entrada> palabras = obtenerPalabrasParaPartida(modalidad);
        PartidaRoscoEntity partida = new PartidaRoscoEntity(
                UUID.randomUUID().toString(), ahora, EstadoPartida.EN_PROGRESO);
        partida.setModalidad(modalidad);

        for (int i = 0; i < palabras.size(); i++) {
            BancoPalabrasRosco.Entrada entrada = palabras.get(i);
            partida.addLetra(new LetraRoscoEntity(
                    entrada.letra(),
                    entrada.definicion(),
                    entrada.palabra(),
                    i == 0 ? EstadoLetra.ACTUAL : EstadoLetra.PENDIENTE,
                    i));
        }
        partida.setIndiceActual(0);
        return toDto(repository.save(partida), ahora);
    }

    private List<BancoPalabrasRosco.Entrada> obtenerPalabrasParaPartida(ModalidadRosco modalidad) {
        List<BancoPalabrasRosco.Entrada> locales = BancoPalabrasRosco.obtener(modalidad, random);
        if (roscoBankRepository.count() == 0) {
            return locales;
        }

        List<BancoPalabrasRosco.Entrada> generadas = locales.stream()
                .map(local -> roscoBankRepository.findById(local.letra())
                        .map(entry -> new BancoPalabrasRosco.Entrada(
                                entry.getLetra(),
                                entry.getPalabra(),
                                entry.getDefinicion()))
                        .orElse(local))
                .toList();
        return generadas;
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
        partida.setIntentos(partida.getIntentos() + 1);

        boolean correcta = normalizar(request.respuesta()).equals(normalizar(letra.getPalabra()));
        EstadoLetra estado = correcta ? EstadoLetra.ACERTADA : EstadoLetra.ERRADA;
        letra.setEstado(estado);
        if (correcta) {
            partida.setPalabrasCorrectas(partida.getPalabrasCorrectas() + 1);
        } else {
            partida.setPalabrasIncorrectas(partida.getPalabrasIncorrectas() + 1);
        }
        int puntos = correcta ? (letra.isPistaUsada() ? PUNTOS_CON_PISTA : PUNTOS_CORRECTA) : 0;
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
        partida.setIntentos(partida.getIntentos() + 1);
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
        if (partida.getPistasUsadas() >= PISTAS_MAXIMAS) {
            throw new InvalidDataException("Se alcanzó el máximo de tres pistas por partida");
        }
        if (letra.isPistaUsada()) {
            throw new InvalidDataException("La letra actual ya tiene una pista activa");
        }

        List<String> letrasReveladas = new java.util.ArrayList<>(
                java.util.Collections.nCopies(letra.getLongitud(), null));
        if (letra.getPosicionPista() != null && letra.getLetraPista() != null) {
            letrasReveladas.set(letra.getPosicionPista(), letra.getLetraPista());
        }

        List<Integer> disponibles = new java.util.ArrayList<>();
        for (int i = 0; i < letrasReveladas.size(); i++) {
            if (letrasReveladas.get(i) == null) {
                disponibles.add(i);
            }
        }
        int posicion = disponibles.get(random.nextInt(disponibles.size()));
        String[] caracteres = letra.getPalabra().split("");
        String letraPista = caracteres[posicion];

        letra.setPistaUsada(true);
        letra.setPosicionPista(posicion);
        letra.setLetraPista(letraPista);
        partida.setPistasUsadas(partida.getPistasUsadas() + 1);
        letrasReveladas.set(posicion, letraPista);

        repository.save(partida);
        return new PistaReveladaResponse(
                letraPista,
                posicion,
                letrasReveladas,
                PUNTOS_CON_PISTA);
    }

    @Override
    public PartidaRosco finalizar(String idPartida) {
        PartidaRoscoEntity partida = buscar(idPartida);
        actualizarTiempo(partida);
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO) {
            partida.setEstadoPartida(EstadoPartida.FINALIZADA);
            partida.setTiempoAcumuladoSegundos(calcularTiempoAcumulado(partida));
        }
        return toDto(repository.save(partida), clock.instant());
    }

    private long calcularTiempoAcumulado(PartidaRoscoEntity partida) {
        if (partida.getEstadoPartida() == EstadoPartida.COMPLETADA) {
            long transcurrido = Duration.between(partida.getIniciadaEn(), clock.instant()).getSeconds();
            return Math.min(transcurrido, duracionPartida(partida));
        }
        return duracionPartida(partida);
    }

    private int duracionPartida(PartidaRoscoEntity partida) {
        return partida.getLetras().size() * SEGUNDOS_POR_LETRA;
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
                        .compareTo(Duration.ofSeconds(duracionPartida(partida))) >= 0) {
            partida.setEstadoPartida(EstadoPartida.TIEMPO_AGOTADO);
            partida.setIndiceActual(-1);
            partida.setTiempoAcumuladoSegundos(duracionPartida(partida));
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
            partida.setTiempoAcumuladoSegundos(calcularTiempoAcumulado(partida));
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

    private String normalizar(String texto) {
        String sinAcentos = Normalizer.normalize(texto.strip(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
        return sinAcentos.replaceAll("\\s+", " ").toUpperCase(Locale.ROOT);
    }

    private PartidaRosco toDto(PartidaRoscoEntity partida, Instant ahora) {
        int segundosRestantes = 0;
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO) {
            long nanosTranscurridos = Math.max(0, Duration.between(partida.getIniciadaEn(), ahora).toNanos());
            long nanosRestantes = Math.max(0, Duration.ofSeconds(duracionPartida(partida)).toNanos() - nanosTranscurridos);
            segundosRestantes = (int) ((nanosRestantes + 999_999_999L) / 1_000_000_000L);
        }

        List<LetraRosco> letras = partida.getLetras().stream()
                .map(letra -> new LetraRosco(
                        letra.getLetra(),
                        letra.getEstado(),
                        letra.getDefinicion(),
                        letra.getLongitud(),
                        null,
                        null,
                        null))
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
