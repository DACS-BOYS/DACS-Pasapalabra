package com.dacs.backend.trivia.service;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.exception.ResourceNotFoundException;
import com.dacs.backend.gamebank.repository.TriviaBankRepository;
import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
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
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class TriviaServiceImpl implements TriviaService {
    private final PartidaTriviaRepository repository;
    private final TriviaBankRepository bankRepository;
    private final PlayerProfileStatsRepository playerRepository;
    private final Clock clock;

    public TriviaServiceImpl(
            PartidaTriviaRepository repository,
            TriviaBankRepository bankRepository,
            PlayerProfileStatsRepository playerRepository,
            Clock clock) {
        this.repository = repository;
        this.bankRepository = bankRepository;
        this.playerRepository = playerRepository;
        this.clock = clock;
    }

    @Override
    public PartidaTriviaDto iniciar(String categoria, String dificultad, int cantidad) {
        if (cantidad < 1) cantidad = 5;
        if (cantidad > 10) cantidad = 10;
        List<com.dacs.backend.gamebank.model.TriviaBankEntity> candidatos =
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
        List<com.dacs.backend.gamebank.model.TriviaBankEntity> seleccionadas =
                candidatos.subList(0, Math.min(cantidad, candidatos.size()));

        PartidaTriviaEntity partida = new PartidaTriviaEntity(
                UUID.randomUUID().toString(),
                categoria == null ? "CULTURA_GENERAL" : categoria,
                dificultad == null ? "FACIL" : dificultad,
                EstadoTrivia.EN_PROGRESO,
                clock.instant());

        for (int i = 0; i < seleccionadas.size(); i++) {
            var bank = seleccionadas.get(i);
            List<String> opciones = new ArrayList<>(bank.getDistractores());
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

        boolean correcta = pregunta.getOpcionCorrecta().equalsIgnoreCase(
                request.opcionSeleccionada().trim());
        pregunta.setRespondida(true);
        int puntosBase = correcta ? 100 : 0;
        int bonificacion = correcta ? Math.max(0, request.tiempoRestante()) * 5 : 0;
        int puntos = puntosBase + bonificacion;
        partida.setPuntaje(partida.getPuntaje() + puntos);
        if (correcta) partida.setPreguntasAcertadas(partida.getPreguntasAcertadas() + 1);
        else partida.setPreguntasErradas(partida.getPreguntasErradas() + 1);

        boolean ultima = partida.getIndiceActual() >= partida.getPreguntas().size() - 1;
        if (ultima) {
            partida.setEstadoPartida(EstadoTrivia.COMPLETADA);
        }
        repository.save(partida);

        PartidaTriviaDto.PreguntaTriviaDto siguiente = null;
        if (!ultima) siguiente = toPreguntaDto(partida, partida.getIndiceActual() + 1);

        if (ultima) registrarResultado(partida);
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
        if (partida.getIndiceActual() >= partida.getPreguntas().size() - 1) {
            partida.setEstadoPartida(EstadoTrivia.COMPLETADA);
            registrarResultado(partida);
        } else {
            partida.setIndiceActual(partida.getIndiceActual() + 1);
        }
        return toDto(repository.save(partida));
    }

    @Override
    public PartidaTriviaDto consultar(String idPartida) {
        return toDto(buscar(idPartida));
    }

    @Override
    public PartidaTriviaDto finalizar(String idPartida) {
        PartidaTriviaEntity partida = buscar(idPartida);
        if (partida.getEstadoPartida() == EstadoTrivia.EN_PROGRESO) {
            partida.setEstadoPartida(EstadoTrivia.COMPLETADA);
            registrarResultado(partida);
        }
        return toDto(repository.save(partida));
    }

    private PartidaTriviaEntity buscar(String idPartida) {
        return repository.findById(idPartida)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No existe la partida de Trivia " + idPartida));
    }

    private void registrarResultado(PartidaTriviaEntity partida) {
        // Sin idUsuario no es posible atribuirlo en el modelo actual.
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
                pregunta.getOpcionCorrecta(),
                20);
    }
}
