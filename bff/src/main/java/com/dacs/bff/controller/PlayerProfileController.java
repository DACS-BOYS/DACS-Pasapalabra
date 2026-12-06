package com.dacs.bff.controller;

import com.dacs.bff.dto.PlayerProfileResponse;
import com.dacs.bff.service.PlayerProfileService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import com.dacs.bff.client.BackendPlayerProfileClient;

@RestController
@RequestMapping({"/bff/api/player", "/api/player", "/player"})
@RequiredArgsConstructor
public class PlayerProfileController {

    private final PlayerProfileService playerProfileService;
    private final BackendPlayerProfileClient backendPlayerProfileClient;

    @GetMapping("/profile")
    @PreAuthorize("hasAnyRole('USER', 'ADMIN')")
    public ResponseEntity<PlayerProfileResponse> getProfile(Authentication authentication) {
        JwtAuthenticationToken jwtAuthentication = (JwtAuthenticationToken) authentication;
        return ResponseEntity.ok(playerProfileService.getProfile(
                jwtAuthentication.getToken(),
                jwtAuthentication.getAuthorities()));
    }

    @PostMapping("/result")
    @PreAuthorize("hasAnyRole('USER', 'ADMIN')")
    public ResponseEntity<BackendPlayerProfileClient.BackendUserStatsResponse> registrarResultado(
            Authentication authentication,
            @RequestParam int puntaje,
            @RequestParam boolean ganada) {
        JwtAuthenticationToken jwtAuthentication = (JwtAuthenticationToken) authentication;
        String idUsuario = jwtAuthentication.getToken().getSubject();
        return ResponseEntity.ok(
                backendPlayerProfileClient.registrarResultado(idUsuario, puntaje, ganada));
    }
}
