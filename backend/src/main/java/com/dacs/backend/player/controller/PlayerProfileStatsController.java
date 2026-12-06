package com.dacs.backend.player.controller;

import com.dacs.backend.player.dto.UserStatsResponse;
import com.dacs.backend.player.service.PlayerProfileStatsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/player-profiles")
public class PlayerProfileStatsController {

    private final PlayerProfileStatsService service;

    public PlayerProfileStatsController(PlayerProfileStatsService service) {
        this.service = service;
    }

    @GetMapping("/{idUsuario}/stats")
    @PreAuthorize("#idUsuario == authentication.name")
    public ResponseEntity<UserStatsResponse> getStats(@PathVariable String idUsuario) {
        return ResponseEntity.ok(service.getStats(idUsuario));
    }

    @PostMapping("/{idUsuario}/result")
    @PreAuthorize("#idUsuario == authentication.name")
    public ResponseEntity<UserStatsResponse> registrarResultado(
            @PathVariable String idUsuario,
            @RequestParam int puntaje,
            @RequestParam boolean ganada) {
        return ResponseEntity.ok(service.registrarResultado(idUsuario, puntaje, ganada));
    }
}
