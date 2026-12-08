package com.dacs.backend.gamebank.controller;

import com.dacs.backend.gamebank.dto.GameBankDto;
import com.dacs.backend.gamebank.service.GameBankService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/game/banks")
public class GameBankController {
    private final GameBankService service;

    public GameBankController(GameBankService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<GameBankDto> getCurrent() {
        return ResponseEntity.ok(service.getCurrent());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<GameBankDto> replace(@RequestBody GameBankDto dto) {
        return ResponseEntity.ok(service.replace(dto));
    }

    @PostMapping("/regenerate")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<GameBankDto> regenerate() {
        return ResponseEntity.ok(service.regenerate());
    }
}
