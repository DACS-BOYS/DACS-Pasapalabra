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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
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
    public ResponseEntity<Void> resultadoObsoleto() {
        return ResponseEntity.status(410).build();
    }

    @PutMapping("/avatar")
    public ResponseEntity<BackendPlayerProfileClient.IdentityResponse> avatar(
            @RequestBody BackendPlayerProfileClient.AvatarRequest request) {
        return ResponseEntity.ok(backendPlayerProfileClient.setAvatar(request));
    }
}
