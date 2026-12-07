package com.dacs.bff.controller;

import com.dacs.bff.client.BackendPlayerProfileClient;
import com.dacs.bff.dto.ranking.RankingResponse;
import com.dacs.bff.exception.InvalidDataException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.Locale;


@RestController
@RequestMapping({
        "/api/ranking",
        "/bff/api/ranking",
        "/ranking"
})
@RequiredArgsConstructor
public class RankingController {
    private final BackendPlayerProfileClient backendPlayerProfileClient;

    @GetMapping("/top")
    public ResponseEntity<RankingResponse> top(
            @RequestParam(defaultValue = "GLOBAL") String periodo,
            @RequestParam(defaultValue = "TODOS") String modo,
            @RequestParam(defaultValue = "10") int limit) {
        periodo = periodo.toUpperCase(Locale.ROOT);
        modo = modo.toUpperCase(Locale.ROOT);
        if (!List.of("GLOBAL", "SEMANAL").contains(periodo)
                || !List.of("TODOS", "ROSCO", "TRIVIA").contains(modo)
                || limit < 1 || limit > 100) {
            throw new InvalidDataException("Filtros de ranking inválidos");
        }
        return ResponseEntity.ok(
                backendPlayerProfileClient.getRanking(periodo, modo, limit));
    }
}
