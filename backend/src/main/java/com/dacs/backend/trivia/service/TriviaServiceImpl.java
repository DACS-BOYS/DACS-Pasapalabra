package com.dacs.backend.trivia.service;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.config.JugadorAutenticado;
import com.dacs.backend.player.model.ResultadoPartidaEntity.ModoJuego;
import com.dacs.backend.player.service.ResultadoPartidaService;
import com.dacs.backend.exception.ResourceNotFoundException;
import com.dacs.backend.trivia.repository.TriviaBankRepository;
import com.dacs.backend.trivia.dto.PartidaTriviaDto;
import com.dacs.backend.trivia.dto.ResponderTriviaDto;
import com.dacs.backend.trivia.dto.ResultadoTriviaDto;
import com.dacs.backend.trivia.model.EstadoTrivia;
import com.dacs.backend.trivia.model.PartidaTriviaEntity;
import com.dacs.backend.trivia.model.PreguntaTriviaEntity;
import com.dacs.backend.trivia.repository.PartidaTriviaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(noRollbackFor = InvalidDataException.class)
public class TriviaServiceImpl implements TriviaService {
    private final PartidaTriviaRepository repository;
    private final TriviaBankRepository bankRepository;
    private final ResultadoPartidaService resultadoService;
    private final Clock clock;

    public TriviaServiceImpl(
            PartidaTriviaRepository repository,
            TriviaBankRepository bankRepository,
            ResultadoPartidaService resultadoService,
            Clock clock) {
        this.repository = repository;
        this.bankRepository = bankRepository;
        this.resultadoService = resultadoService;
        this.clock = clock;
    }

    @Override
    public PartidaTriviaDto iniciar(String categoria, String dificultad, int cantidad) {
        if (cantidad < 1) cantidad = 5;
        if (cantidad > 10) cantidad = 10;
        List<com.dacs.backend.trivia.model.TriviaBankEntity> candidatos =
                new ArrayList<>(bankRepository.findAll());
        if (candidatos.isEmpty()) {
            throw new InvalidDataException(
                    "No hay banco de Trivia persistido. Genere nuevas partidas desde el lobby.");
        }

        if (categoria != null) {
            candidatos.removeIf(item -> !categoria.equalsIgnoreCase(item.getCategoria()));
        }
        if (dificultad != null) {
            candidatos.removeIf(item -> !dificultad.equalsIgnoreCase(item.getDificultad()));
        }
        if (candidatos.size() < cantidad) {
            candidatos = new ArrayList<>(bankRepository.findAll());
        }
        Collections.shuffle(candidatos);
        List<com.dacs.backend.trivia.model.TriviaBankEntity> seleccionadas =
                candidatos.subList(0, Math.min(cantidad, candidatos.size()));

        PartidaTriviaEntity partida = new PartidaTriviaEntity(
                UUID.randomUUID().toString(),
                categoria == null ? "CULTURA_GENERAL" : categoria,
                dificultad == null ? "FACIL" : dificultad,
                EstadoTrivia.EN_PROGRESO,
                clock.instant());
        partida.asignarJugador(JugadorAutenticado.subject(), JugadorAutenticado.username());
        partida.setPreguntaIniciadaEn(clock.instant());

        for (int i = 0; i < seleccionadas.size(); i++) {
            var bank = seleccionadas.get(i);
            List<String> distractores = bank.getDistractores().size() >= 3
                    ? new ArrayList<>(bank.getDistractores()).subList(0, 3)
                    : new ArrayList<>(List.of("Opción A", "Opción B", "Opción C"));
            List<String> opciones = new ArrayList<>(distractores);
            opciones.add(bank.getOpcionCorrecta());
            Collections.shuffle(opciones);
            partida.addPregunta(new PreguntaTriviaEntity(
                    bank.getIdPregunta(),
                    bank.getEnunciado(),
                    bank.getOpcionCorrecta(),
                    opciones,
                    i));
        }
        partida.setIndiceActual(0);
        return toDto(repository.save(partida));
    }

    @Override
    public ResultadoTriviaDto responder(ResponderTriviaDto request) {
        PartidaTriviaEntity partida = buscar(request.idPartida());
        if (partida.getEstadoPartida() != EstadoTrivia.EN_PROGRESO) {
            throw new InvalidDataException("La partida ya finalizó.");
        }
        if (partida.getIndiceActual() < 0 ||
                partida.getIndiceActual() >= partida.getPreguntas().size()) {
            throw new InvalidDataException("La partida no tiene una pregunta activa.");
        }
        PreguntaTriviaEntity pregunta = partida.getPreguntas().get(partida.getIndiceActual());
        if (!pregunta.getIdPregunta().equals(request.idPregunta())) {
            throw new InvalidDataException("La pregunta indicada no es la actual.");
        }
        if (pregunta.isRespondida()) {
            throw new InvalidDataException("La pregunta ya fue respondida.");
        }

        String opcion = request.opcionSeleccionada() == null ? "" : request.opcionSeleccionada().trim();
        if (!opcion.isEmpty() && pregunta.getOpciones().stream().noneMatch(opcion::equals)) {
            throw new InvalidDataException("La opción no pertenece a la pregunta.");
        }
        long transcurridos = Math.max(0, Duration.between(partida.getPreguntaIniciadaEn(), clock.instant()).toMillis());
        if (opcion.isEmpty() && transcurridos < 20_000) {
            throw new InvalidDataException("La pregunta aún no venció.");
        }
        boolean correcta = transcurridos < 20_000 && pregunta.getOpcionCorrecta().equals(opcion);
        pregunta.setRespondida(true);
        int puntosBase = correcta ? 100 : 0;
        int bonificacion = correcta ? (int) Math.max(0, (20_000 - transcurridos) / 1000) * 5 : 0;
        int puntos = puntosBase + bonificacion;
        partida.setPuntaje(partida.getPuntaje() + puntos);
        if (correcta) partida.setPreguntasAcertadas(partida.getPreguntasAcertadas() + 1);
        else partida.setPreguntasErradas(partida.getPreguntasErradas() + 1);

        boolean ultima = partida.getIndiceActual() >= partida.getPreguntas().size() - 1;
        if (ultima) {
            partida.setEstadoPartida(EstadoTrivia.COMPLETADA);
            registrarResultado(partida, transcurridos >= 20_000
                    ? partida.getPreguntaIniciadaEn().plusSeconds(20) : clock.instant());
        }
        repository.save(partida);

        PartidaTriviaDto.PreguntaTriviaDto siguiente = null;
        if (!ultima) siguiente = toPreguntaDto(partida, partida.getIndiceActual() + 1);

        return new ResultadoTriviaDto(
                correcta,
                pregunta.getOpcionCorrecta(),
                puntosBase,
                bonificacion,
                puntos,
                partida.getPuntaje(),
                siguiente,
                ultima);
    }

    @Override
    public PartidaTriviaDto avanzar(String idPartida) {
        PartidaTriviaEntity partida = buscar(idPartida);
        if (partida.getEstadoPartida() != EstadoTrivia.EN_PROGRESO) {
            return toDto(partida);
        }
        if (!partida.getPreguntas().get(partida.getIndiceActual()).isRespondida()) {
            throw new InvalidDataException("La pregunta actual no fue respondida.");
        }
        if (partida.getIndiceActual() >= partida.getPreguntas().size() - 1) {
            partida.setEstadoPartida(EstadoTrivia.COMPLETADA);
            registrarResultado(partida, clock.instant());
        } else {
            partida.setIndiceActual(partida.getIndiceActual() + 1);
            partida.setPreguntaIniciadaEn(clock.instant());
        }
        return toDto(repository.save(partida));
    }

    @Override
    public PartidaTriviaDto consultar(String idPartida) {
        PartidaTriviaEntity partida = buscar(idPartida);
        return toDto(partida);
    }

    @Override
    public PartidaTriviaDto finalizar(String idPartida) {
        PartidaTriviaEntity partida = buscar(idPartida);
        if (partida.getEstadoPartida() == EstadoTrivia.EN_PROGRESO) {
            partida.setEstadoPartida(EstadoTrivia.ABANDONADA);
            partida.setPuntaje(0);
        }
        return toDto(repository.save(partida));
    }

    private PartidaTriviaEntity buscar(String idPartida) {
        PartidaTriviaEntity partida = repository.buscarConBloqueo(idPartida)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No existe la partida de Trivia " + idPartida));
        JugadorAutenticado.comprobarPropietario(partida.getIdUsuario());
        return partida;
    }

    private void registrarResultado(PartidaTriviaEntity partida, Instant finalizadaEn) {
        resultadoService.registrar(partida.getIdPartida(), partida.getIdUsuario(), partida.getUsername(),
                ModoJuego.TRIVIA, partida.getPuntaje(), partida.getPreguntasAcertadas(),
                partida.getPreguntas().size(), partida.getPreguntasAcertadas() == partida.getPreguntas().size(),
                finalizadaEn);
    }

    private PartidaTriviaDto toDto(PartidaTriviaEntity partida) {
        PartidaTriviaDto.PreguntaTriviaDto actual = null;
        if (partida.getEstadoPartida() == EstadoTrivia.EN_PROGRESO
                && partida.getIndiceActual() >= 0
                && partida.getIndiceActual() < partida.getPreguntas().size()) {
            actual = toPreguntaDto(partida, partida.getIndiceActual());
        }
        return new PartidaTriviaDto(
                partida.getIdPartida(),
                partida.getCategoria(),
                partida.getDificultad(),
                partida.getPuntaje(),
                actual,
                partida.getEstadoPartida().name(),
                partida.getPreguntas().size(),
                partida.getPreguntasAcertadas(),
                partida.getPreguntasErradas(),
                partida.getPreguntas().stream()
                        .map(pregunta -> toPreguntaDto(partida, pregunta.getOrden()))
                        .toList());
    }

    private PartidaTriviaDto.PreguntaTriviaDto toPreguntaDto(
            PartidaTriviaEntity partida,
            int index) {
        PreguntaTriviaEntity pregunta = partida.getPreguntas().get(index);
        return new PartidaTriviaDto.PreguntaTriviaDto(
                pregunta.getIdPregunta(),
                index + 1,
                partida.getPreguntas().size(),
                partida.getCategoria(),
                partida.getDificultad(),
                pregunta.getEnunciado(),
                pregunta.getOpciones(),
                null,
                20);
    }
}
