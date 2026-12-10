package com.dacs.backend.rosco.service;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.config.JugadorAutenticado;
import com.dacs.backend.player.model.ResultadoPartidaEntity.ModoJuego;
import com.dacs.backend.player.service.ResultadoPartidaService;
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
    private static final int DURACION_PARTIDA_SEGUNDOS = 380;
    private static final int SEGUNDOS_POR_LETRA_HISTORICA = 6;
    private static final int PISTAS_MAXIMAS = 3;
    private static final int PUNTOS_CORRECTA = 100;
    private static final int PUNTOS_CON_PISTA = 50;
    private static final Duration DURACION_REVELACION = Duration.ofMillis(1800);
    private final PartidaRoscoRepository repository;
    private final Clock clock;
    private final Random random = new Random();
    private final RoscoBankRepository roscoBankRepository;
    private final ResultadoPartidaService resultadoService;

    public PartidaRoscoServiceImpl(
            PartidaRoscoRepository repository,
            Clock clock,
            RoscoBankRepository roscoBankRepository,
            ResultadoPartidaService resultadoService) {
        this.repository = repository;
        this.clock = clock;
        this.roscoBankRepository = roscoBankRepository;
        this.resultadoService = resultadoService;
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
        partida.asignarJugador(JugadorAutenticado.subject(), JugadorAutenticado.username());
        partida.setModalidad(modalidad);
        partida.setDuracionSegundos(DURACION_PARTIDA_SEGUNDOS);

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
        Instant ahora = clock.instant();
        actualizarEstado(partida, ahora);
        registrarSiTermino(partida, ahora);
        return toDto(repository.save(partida), ahora);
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
        int tiempoRestante;
        if (correcta) {
            avanzar(partida, partida.getIndiceActual(), clock.instant());
            tiempoRestante = toDto(partida, clock.instant()).tiempoRestante();
        } else {
            Instant respondidaEn = clock.instant();
            partida.setRevelacionIniciadaEn(respondidaEn);
            tiempoRestante = toDto(partida, respondidaEn).tiempoRestante();
            if (!quedanLetras(partida)) {
                avanzar(partida, partida.getIndiceActual(), respondidaEn);
            }
        }
        registrarSiTermino(partida, clock.instant());
        repository.save(partida);

        return new ResultadoValidacionResponse(
                correcta,
                correcta ? null : letra.getPalabra(),
                puntos,
                partida.getPuntaje(),
                estado,
                partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO,
                tiempoRestante);
    }

    @Override
    public PartidaRosco pasar(PasarLetraRequest request) {
        PartidaRoscoEntity partida = buscar(request.idPartida());
        asegurarEnProgreso(partida);
        LetraRoscoEntity letra = validarLetraActual(partida, request.letra());
        partida.setIntentos(partida.getIntentos() + 1);
        letra.setEstado(EstadoLetra.PASADA);
        letra.setVecesPasada(letra.getVecesPasada() + 1);
        avanzar(partida, partida.getIndiceActual(), clock.instant());
        registrarSiTermino(partida, clock.instant());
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
        Instant ahora = clock.instant();
        if (partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO
                && resultadoService.existe(idPartida)) {
            return toDto(partida, ahora);
        }
        if (partida.getEstadoPartida() == EstadoPartida.COMPLETADA) {
            if (Boolean.TRUE.equals(partida.getResultadoPendiente())) {
                partida.setResultadoPendiente(false);
            }
            return toDto(repository.save(partida), ahora);
        }
        if (partida.getEstadoPartida() != EstadoPartida.FINALIZADA) {
            if (partida.getRevelacionIniciadaEn() != null) {
                partida.setIniciadaEn(partida.getIniciadaEn().plus(
                        Duration.between(partida.getRevelacionIniciadaEn(), ahora)));
                partida.setRevelacionIniciadaEn(null);
            }
            partida.setEstadoPartida(EstadoPartida.FINALIZADA);
            partida.setResultadoPendiente(false);
            partida.setIndiceActual(-1);
            partida.setPuntaje(0);
            partida.setTiempoAcumuladoSegundos(calcularTiempoAcumulado(partida, ahora));
        }

        return toDto(repository.save(partida), ahora);
    }

    @Override
    public PartidaRosco confirmarResultado(String idPartida) {
        PartidaRoscoEntity partida = buscar(idPartida);
        Instant ahora = clock.instant();
        actualizarEstado(partida, ahora);
        if ((partida.getEstadoPartida() == EstadoPartida.COMPLETADA
                || partida.getEstadoPartida() == EstadoPartida.TIEMPO_AGOTADO)
                && !Boolean.TRUE.equals(partida.getResultadoPendiente())
                && resultadoService.existe(idPartida)) {
            return toDto(partida, ahora);
        }
        if (partida.getRevelacionIniciadaEn() != null
                && ahora.isBefore(partida.getRevelacionIniciadaEn().plus(DURACION_REVELACION))) {
            throw new InvalidDataException("La revelación debe durar al menos 1,8 segundos");
        }
        boolean vencida = partida.getEstadoPartida() == EstadoPartida.TIEMPO_AGOTADO;
        if (!Boolean.TRUE.equals(partida.getResultadoPendiente())
                || (partida.getEstadoPartida() != EstadoPartida.COMPLETADA && !vencida)) {
            throw new InvalidDataException("La partida no terminó y no puede registrar puntos");
        }
        registrarSiTermino(partida, ahora);
        return toDto(repository.save(partida), ahora);
    }

    @Override
    public PartidaRosco reanudar(String idPartida) {
        PartidaRoscoEntity partida = buscar(idPartida);
        if (partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO) {
            if (partida.getRevelacionIniciadaEn() != null) {
                if (clock.instant().isBefore(partida.getRevelacionIniciadaEn().plus(DURACION_REVELACION))) {
                    throw new InvalidDataException("La revelación debe durar al menos 1,8 segundos");
                }
                partida.setRevelacionIniciadaEn(null);
                repository.save(partida);
            }
            registrarSiTermino(partida, clock.instant());
            repository.save(partida);
            return toDto(partida, clock.instant());
        }
        if (partida.getRevelacionIniciadaEn() == null) {
            throw new InvalidDataException("La partida no está mostrando una respuesta");
        }
        if (Duration.between(partida.getRevelacionIniciadaEn(), clock.instant()).compareTo(DURACION_REVELACION) < 0) {
            throw new InvalidDataException("La revelación debe durar al menos 1,8 segundos");
        }
        actualizarEstado(partida, clock.instant());
        registrarSiTermino(partida, clock.instant());
        return toDto(repository.save(partida), clock.instant());
    }

    private long calcularTiempoAcumulado(PartidaRoscoEntity partida, Instant ahora) {
        long transcurrido = Duration.between(partida.getIniciadaEn(), ahora).getSeconds();
        return Math.max(0, Math.min(transcurrido, duracionPartida(partida)));
    }

    private PartidaRoscoEntity buscar(String idPartida) {
        PartidaRoscoEntity partida = repository.buscarConBloqueo(idPartida)
                .orElseThrow(() -> new ResourceNotFoundException("No existe la partida " + idPartida));
        JugadorAutenticado.comprobarPropietario(partida.getIdUsuario());
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO) {
            duracionPartida(partida);
        }
        return partida;
    }

    private int duracionPartida(PartidaRoscoEntity partida) {
        Integer duracion = partida.getDuracionSegundos();
        if (duracion != null && duracion <= 0) {
            throw new InvalidDataException("La duración de la partida no es válida");
        }
        int cantidad = partida.getLetras().size();
        if (cantidad <= 0) {
            throw new InvalidDataException("La cantidad de letras de la partida no es válida");
        }
        if (duracion != null) {
            return duracion;
        }
        if (cantidad > Integer.MAX_VALUE / SEGUNDOS_POR_LETRA_HISTORICA) {
            throw new InvalidDataException("La cantidad de letras de la partida no es válida");
        }
        return cantidad * SEGUNDOS_POR_LETRA_HISTORICA;
    }

    private void asegurarEnProgreso(PartidaRoscoEntity partida) {
        actualizarEstado(partida, clock.instant());
        if (partida.getRevelacionIniciadaEn() != null) {
            throw new InvalidDataException("La partida está mostrando una respuesta");
        }
        if (partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO) {
            repository.save(partida);
            throw new InvalidDataException("La partida ya finalizó y no admite más acciones");
        }
    }

    private void actualizarEstado(PartidaRoscoEntity partida, Instant ahora) {
        if (partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO
                && partida.getRevelacionIniciadaEn() != null
                && !ahora.isBefore(partida.getRevelacionIniciadaEn().plus(DURACION_REVELACION))) {
            partida.setRevelacionIniciadaEn(null);
        }
        if (partida.getEstadoPartida() != EstadoPartida.EN_PROGRESO)
            return;
        if (partida.getRevelacionIniciadaEn() != null) {
            Instant reveladaEn = partida.getRevelacionIniciadaEn();
            Instant finPausa = reveladaEn.plus(DURACION_REVELACION);
            if (ahora.isBefore(finPausa))
                return;
            boolean terminada = !quedanLetras(partida);
            if (!terminada) {
                partida.setIniciadaEn(partida.getIniciadaEn().plus(DURACION_REVELACION));
            }
            partida.setRevelacionIniciadaEn(null);
            avanzar(partida, partida.getIndiceActual(), terminada ? reveladaEn : finPausa);
        }
        if (partida.getEstadoPartida() == EstadoPartida.EN_PROGRESO
                && Duration.between(partida.getIniciadaEn(), ahora)
                        .compareTo(Duration.ofSeconds(duracionPartida(partida))) >= 0) {
            partida.setEstadoPartida(EstadoPartida.TIEMPO_AGOTADO);
            partida.setResultadoPendiente(true);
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

    private void avanzar(PartidaRoscoEntity partida, int indiceAnterior, Instant finalizadaEn) {
        List<LetraRoscoEntity> letras = partida.getLetras();
        int siguiente = buscarSiguiente(letras, indiceAnterior, EstadoLetra.PENDIENTE, 0);
        if (siguiente < 0) {
            siguiente = buscarSiguiente(letras, indiceAnterior, EstadoLetra.PASADA, 1);
        }

        if (siguiente < 0) {
            partida.setEstadoPartida(EstadoPartida.COMPLETADA);
            partida.setResultadoPendiente(true);
            partida.setIndiceActual(-1);
            partida.setTiempoAcumuladoSegundos(calcularTiempoAcumulado(partida, finalizadaEn));
            return;
        }

        partida.setIndiceActual(siguiente);
        letras.get(siguiente).setEstado(EstadoLetra.ACTUAL);
    }

    private boolean quedanLetras(PartidaRoscoEntity partida) {
        return buscarSiguiente(partida.getLetras(), partida.getIndiceActual(), EstadoLetra.PENDIENTE, 0) >= 0
                || buscarSiguiente(partida.getLetras(), partida.getIndiceActual(), EstadoLetra.PASADA, 1) >= 0;
    }

    private void registrarResultado(PartidaRoscoEntity partida, Instant finalizadaEn) {
        resultadoService.registrar(partida.getIdPartida(), partida.getIdUsuario(), partida.getUsername(),
                ModoJuego.ROSCO, partida.getPuntaje(), partida.getPalabrasCorrectas(),
                partida.getLetras().size(), partida.getPalabrasCorrectas() == partida.getLetras().size(),
                finalizadaEn);
    }

    private void registrarSiTermino(PartidaRoscoEntity partida, Instant ahora) {
        if (!Boolean.TRUE.equals(partida.getResultadoPendiente()))
            return;
        if (partida.getEstadoPartida() != EstadoPartida.COMPLETADA
                && partida.getEstadoPartida() != EstadoPartida.TIEMPO_AGOTADO)
            return;
        Instant finalizadaEn = partida.getEstadoPartida() == EstadoPartida.TIEMPO_AGOTADO
                ? partida.getIniciadaEn().plusSeconds(duracionPartida(partida))
                : ahora;
        registrarResultado(partida, finalizadaEn);
        partida.setResultadoPendiente(false);
    }

    public void procesarVencimiento(String idPartida) {
        PartidaRoscoEntity partida = repository.buscarConBloqueo(idPartida).orElse(null);
        if (partida == null || partida.getIdUsuario() == null)
            return;
        actualizarEstado(partida, clock.instant());
        repository.save(partida);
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
            if (partida.getRevelacionIniciadaEn() != null) {
                ahora = partida.getRevelacionIniciadaEn();
            }
            long nanosTranscurridos = Math.max(0, Duration.between(partida.getIniciadaEn(), ahora).toNanos());
            long nanosRestantes = Math.max(0,
                    Duration.ofSeconds(duracionPartida(partida)).toNanos() - nanosTranscurridos);
            segundosRestantes = (int) ((nanosRestantes + 999_999_999L) / 1_000_000_000L);
        }

        List<LetraRosco> letras = partida.getLetras().stream()
                .map(letra -> new LetraRosco(
                        letra.getLetra(),
                        letra.getEstado(),
                        letra.getDefinicion(),
                        letra.getLongitud(),
                        letra.isPistaUsada() ? pistaActual(letra) : null,
                        letra.isPistaUsada(),
                        letra.isPistaUsada() ? PUNTOS_CON_PISTA : PUNTOS_CORRECTA))
                .toList();
        return new PartidaRosco(
                partida.getIdPartida(),
                partida.getPuntaje(),
                segundosRestantes,
                letras,
                partida.getIndiceActual(),
                partida.getEstadoPartida());
    }

    private String[] pistaActual(LetraRoscoEntity letra) {
        String[] pista = new String[letra.getLongitud()];
        pista[letra.getPosicionPista()] = letra.getLetraPista();
        return pista;
    }
}
