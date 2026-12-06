package com.dacs.bff.controller;

import com.dacs.bff.dto.trivia.PartidaTriviaDto;
import com.dacs.bff.dto.trivia.ResponderTriviaDto;
import com.dacs.bff.dto.trivia.ResultadoTriviaDto;
import com.dacs.bff.service.TriviaService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({
        "/api/game/trivia",
        "/game/trivia",
        "/bff/api/game/trivia",
        "/bff/game/trivia"
})
@RequiredArgsConstructor
public class TriviaController {
    private final TriviaService triviaService;

    @PostMapping("/start")
    public ResponseEntity<PartidaTriviaDto> iniciar(
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String dificultad,
            @RequestParam(defaultValue = "5") int cantidad) {
        return ResponseEntity.ok(triviaService.iniciar(categoria, dificultad, cantidad));
    }

    @GetMapping("/{idPartida}")
    public ResponseEntity<PartidaTriviaDto> consultar(@PathVariable String idPartida) {
        return ResponseEntity.ok(triviaService.consultar(idPartida));
    }

    @PostMapping("/responder")
    public ResponseEntity<ResultadoTriviaDto> responder(@RequestBody ResponderTriviaDto request) {
        return ResponseEntity.ok(triviaService.responder(request));
    }

    @PostMapping("/{idPartida}/siguiente")
    public ResponseEntity<PartidaTriviaDto> siguiente(@PathVariable String idPartida) {
        return ResponseEntity.ok(triviaService.avanzar(idPartida));
    }

    @PostMapping("/{idPartida}/finalizar")
    public ResponseEntity<PartidaTriviaDto> finalizar(@PathVariable String idPartida) {
        return ResponseEntity.ok(triviaService.finalizar(idPartida));
    }
}
