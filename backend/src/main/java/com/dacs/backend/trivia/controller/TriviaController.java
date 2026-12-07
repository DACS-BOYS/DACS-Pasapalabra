package com.dacs.backend.trivia.controller;

import com.dacs.backend.trivia.dto.PartidaTriviaDto;
import com.dacs.backend.trivia.dto.ResponderTriviaDto;
import com.dacs.backend.trivia.dto.ResultadoTriviaDto;
import com.dacs.backend.trivia.service.TriviaService;
import com.dacs.backend.player.service.PlayerIdentityService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/partidas/trivia")
public class TriviaController {
    private final TriviaService service;
    private final PlayerIdentityService identity;

    public TriviaController(TriviaService service, PlayerIdentityService identity) {
        this.service = service;
        this.identity = identity;
    }

    @PostMapping("/start")
    public ResponseEntity<PartidaTriviaDto> iniciar(
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String dificultad,
            @RequestParam(defaultValue = "5") int cantidad) {
        identity.actualizar(null);
        return ResponseEntity.ok(service.iniciar(categoria, dificultad, cantidad));
    }

    @GetMapping("/{idPartida}")
    public ResponseEntity<PartidaTriviaDto> consultar(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.consultar(idPartida));
    }

    @PostMapping("/responder")
    public ResponseEntity<ResultadoTriviaDto> responder(@RequestBody ResponderTriviaDto request) {
        return ResponseEntity.ok(service.responder(request));
    }

    @PostMapping("/{idPartida}/siguiente")
    public ResponseEntity<PartidaTriviaDto> siguiente(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.avanzar(idPartida));
    }

    @PostMapping("/{idPartida}/finalizar")
    public ResponseEntity<PartidaTriviaDto> finalizar(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.finalizar(idPartida));
    }
}
