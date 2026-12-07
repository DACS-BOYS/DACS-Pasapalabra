package com.dacs.bff.controller;

import com.dacs.bff.dto.rosco.*;
import com.dacs.bff.service.RoscoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping({
        "/api/game/rosco",
        "/game/rosco",
        "/bff/api/game/rosco",
        "/bff/game/rosco"
})
@RequiredArgsConstructor
public class RoscoController {

    private final RoscoService roscoService;

    @PostMapping("/start")
    public ResponseEntity<PartidaRoscoDto> iniciar(
            @RequestParam(name = "modalidad", defaultValue = "COMPLETO") String modalidad) {
        return ResponseEntity.ok(roscoService.iniciar(modalidad));
    }

    @GetMapping("/{idPartida}")
    public ResponseEntity<PartidaRoscoDto> consultar(@PathVariable String idPartida) {
        return ResponseEntity.ok(roscoService.consultar(idPartida));
    }

    @PostMapping("/validate")
    public ResponseEntity<ResultadoValidacionDto> responder(
            @Valid @RequestBody ValidarRespuestaDto request) {
        return ResponseEntity.ok(roscoService.responder(request));
    }

    @PostMapping("/pass")
    public ResponseEntity<PartidaRoscoDto> pasar(@Valid @RequestBody PasarLetraDto request) {
        return ResponseEntity.ok(roscoService.pasar(request));
    }

    @PostMapping("/hint")
    public ResponseEntity<PistaReveladaDto> pedirPista(
            @Valid @RequestBody SolicitarPistaDto request) {
        return ResponseEntity.ok(roscoService.pedirPista(request));
    }

    @PostMapping("/{idPartida}/finish")
    public ResponseEntity<PartidaRoscoDto> finalizar(@PathVariable String idPartida) {
        return ResponseEntity.ok(roscoService.finalizar(idPartida));
    }

    @PostMapping("/{idPartida}/confirm")
    public ResponseEntity<PartidaRoscoDto> confirmarResultado(@PathVariable String idPartida) {
        return ResponseEntity.ok(roscoService.confirmarResultado(idPartida));
    }

    @PostMapping("/{idPartida}/resume")
    public ResponseEntity<PartidaRoscoDto> reanudar(@PathVariable String idPartida) {
        return ResponseEntity.ok(roscoService.reanudar(idPartida));
    }
}
