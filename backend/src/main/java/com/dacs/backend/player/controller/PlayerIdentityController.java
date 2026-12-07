package com.dacs.backend.player.controller;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.player.model.PlayerIdentityEntity;
import com.dacs.backend.player.service.PlayerIdentityService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/player-profiles/me/identity")
public class PlayerIdentityController {
    private final PlayerIdentityService service;

    public PlayerIdentityController(PlayerIdentityService service) { this.service = service; }

    public record IdentityResponse(String username, String avatarSet) {}
    public record AvatarRequest(String avatarSet) {}

    @GetMapping
    public IdentityResponse current() {
        PlayerIdentityEntity identity = service.actualizar(null);
        return new IdentityResponse(identity.getUsername(), identity.getAvatarSet());
    }

    @PutMapping("/avatar")
    public IdentityResponse avatar(@RequestBody AvatarRequest request) {
        if (request.avatarSet() == null || !List.of("set1", "set2", "set3", "set4").contains(request.avatarSet())) {
            throw new InvalidDataException("Set de avatar inválido");
        }
        PlayerIdentityEntity identity = service.actualizar(request.avatarSet());
        return new IdentityResponse(identity.getUsername(), identity.getAvatarSet());
    }

}
