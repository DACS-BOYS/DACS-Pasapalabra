package com.dacs.bff.controller;

import com.dacs.bff.client.BackendPlayerProfileClient;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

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
    public ResponseEntity<Map<String, Object>> top(
            @RequestParam(defaultValue = "GLOBAL") String periodo,
            @RequestParam(defaultValue = "TODOS") String modo,
            @RequestParam(defaultValue = "10") int limit) {
        return ResponseEntity.ok(
                backendPlayerProfileClient.getRanking(periodo, modo, limit));
    }
}
