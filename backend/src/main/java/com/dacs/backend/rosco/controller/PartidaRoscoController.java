package com.dacs.backend.rosco.controller;

import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.ResultadoValidacionResponse;
import com.dacs.backend.rosco.dto.PistaReveladaResponse;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.model.ModalidadRosco;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;
import com.dacs.backend.rosco.service.PartidaRoscoService;
import com.dacs.backend.player.service.PlayerIdentityService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;

@RestController
@RequestMapping("/partidas/rosco")
public class PartidaRoscoController {
    private final PartidaRoscoService service;
    private final PlayerIdentityService identity;

    public PartidaRoscoController(PartidaRoscoService service, PlayerIdentityService identity) {
        this.service = service;
        this.identity = identity;
    }

    @PostMapping
    public ResponseEntity<PartidaRosco> iniciar(
            @RequestParam(name = "modalidad", defaultValue = "COMPLETO") ModalidadRosco modalidad) {
        identity.actualizar(null);
        PartidaRosco partida = service.iniciar(modalidad);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{idPartida}")
                .buildAndExpand(partida.idPartida())
                .toUri();
        return ResponseEntity.created(location).body(partida);
    }

    @GetMapping("/{idPartida}")
    public ResponseEntity<PartidaRosco> consultar(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.consultar(idPartida));
    }

    @PostMapping("/respuestas")
    public ResponseEntity<ResultadoValidacionResponse> responder(
            @Valid @RequestBody ValidarRespuestaRequest request) {
        return ResponseEntity.ok(service.responder(request));
    }

    @PostMapping("/pasar")
    public ResponseEntity<PartidaRosco> pasar(@Valid @RequestBody PasarLetraRequest request) {
        return ResponseEntity.ok(service.pasar(request));
    }

    @PostMapping("/pistas")
    public ResponseEntity<PistaReveladaResponse> pedirPista(
            @Valid @RequestBody SolicitarPistaRequest request) {
        return ResponseEntity.ok(service.pedirPista(request));
    }

    @PostMapping("/{idPartida}/finalizar")
    public ResponseEntity<PartidaRosco> finalizar(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.finalizar(idPartida));
    }

    @PostMapping("/{idPartida}/reanudar")
    public ResponseEntity<PartidaRosco> reanudar(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.reanudar(idPartida));
    }

    @PostMapping("/{idPartida}/confirmar")
    public ResponseEntity<PartidaRosco> confirmarResultado(@PathVariable String idPartida) {
        return ResponseEntity.ok(service.confirmarResultado(idPartida));
    }
}
