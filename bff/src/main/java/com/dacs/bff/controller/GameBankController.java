package com.dacs.bff.controller;

import com.dacs.bff.dto.bank.GameBankResponse;
import com.dacs.bff.service.GameBankService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({
        "/api/game/banks",
        "/game/banks",
        "/bff/api/game/banks",
        "/bff/game/banks"
})
@RequiredArgsConstructor
public class GameBankController {

    private final GameBankService gameBankService;

    @GetMapping
    public ResponseEntity<GameBankResponse> getCurrent() {
        return ResponseEntity.ok(gameBankService.getCurrent());
    }

    @PostMapping("/regenerate")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<GameBankResponse> regenerate() {
        return ResponseEntity.ok(gameBankService.regenerate());
    }
}
