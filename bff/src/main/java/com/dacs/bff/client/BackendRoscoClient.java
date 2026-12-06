package com.dacs.bff.client;

import com.dacs.bff.client.config.FeignClientConfig;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(
        contextId = "backendRoscoClient",
        name = "apiBackendClient",
        url = "${MS_BACKEND_URL:http://localhost:9003/backend}",
        configuration = FeignClientConfig.class
)
public interface BackendRoscoClient {

    @GetMapping("/game/banks")
    GameBankDto getGameBanks();

    @PutMapping("/game/banks")
    GameBankDto replaceGameBanks(@RequestBody GameBankDto dto);

    @PostMapping("/game/banks/regenerate")
    GameBankDto regenerateGameBanks();

    @PostMapping("/partidas/rosco")
    BackendPartidaRoscoDto iniciar(@RequestParam(name = "modalidad", defaultValue = "COMPLETO") String modalidad);

    @GetMapping("/partidas/rosco/{idPartida}")
    BackendPartidaRoscoDto consultar(@PathVariable("idPartida") String idPartida);

    @PostMapping("/partidas/rosco/respuestas")
    BackendResultadoValidacionDto responder(@RequestBody BackendValidarRespuestaDto request);

    @PostMapping("/partidas/rosco/pasar")
    BackendPartidaRoscoDto pasar(@RequestBody BackendPasarLetraDto request);

    @PostMapping("/partidas/rosco/pistas")
    BackendPistaReveladaDto pedirPista(@RequestBody BackendSolicitarPistaDto request);

    @PostMapping("/partidas/rosco/{idPartida}/finalizar")
    BackendPartidaRoscoDto finalizar(@PathVariable("idPartida") String idPartida);

    record BackendPartidaRoscoDto(
            String idPartida,
            int puntaje,
            int tiempoRestante,
            List<BackendLetraRoscoDto> letras,
            int indiceActual,
            String estadoPartida
    ) {}

    record BackendLetraRoscoDto(
            String letra,
            String estado,
            String definicion,
            int longitud,
            List<String> letrasPista,
            Boolean pistaUsada,
            Integer puntosPotenciales
    ) {}

    record BackendResultadoValidacionDto(
            boolean esCorrecta,
            String palabraSolucion,
            int puntosOtorgados,
            int nuevoPuntaje,
            String nuevoEstado,
            boolean partidaFinalizada
    ) {}

    record BackendValidarRespuestaDto(
            String idPartida,
            String letra,
            String respuesta
    ) {}

    record BackendPasarLetraDto(String idPartida, String letra) {}

    record BackendSolicitarPistaDto(String idPartida, String letra) {}

    record BackendPistaReveladaDto(
            String letraPista,
            int posicion,
            List<String> letrasReveladas,
            int puntajePotencial
    ) {}

    record GameBankDto(
            String roscoSource,
            String triviaSource,
            List<RoscoEntry> rosco,
            List<TriviaEntry> trivia,
            int roscoChanged,
            int triviaChanged,
            String warning
    ) {}

    record RoscoEntry(String letra, String palabra, String definicion) {}

    record TriviaEntry(
            String idPregunta,
            String categoria,
            String dificultad,
            String enunciado,
            String opcionCorrecta,
            List<String> distractores
    ) {}
}
