package com.dacs.backend.ranking;

import com.dacs.backend.player.model.PlayerProfileStatsEntity;
import com.dacs.backend.player.repository.PlayerProfileStatsRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/ranking")
public class RankingController {
    private final PlayerProfileStatsRepository repository;

    public RankingController(PlayerProfileStatsRepository repository) {
        this.repository = repository;
    }

    @GetMapping("/top")
    public ResponseEntity<Map<String, Object>> top(
            @RequestParam(defaultValue = "GLOBAL") String periodo,
            @RequestParam(defaultValue = "TODOS") String modo,
            @RequestParam(defaultValue = "10") int limit,
            Authentication authentication) {
        List<PlayerProfileStatsEntity> profiles =
                repository.findAllByOrderByPuntajeAcumuladoDesc();
        int size = Math.min(Math.max(limit, 1), profiles.size());
        List<Map<String, Object>> top = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            var profile = profiles.get(i);
            top.add(Map.of(
                    "posicion", i + 1,
                    "idUsuario", profile.getIdUsuario(),
                    "username", profile.getIdUsuario(),
                    "avatarUrl", "https://robohash.dark-gaming.com/" + profile.getIdUsuario(),
                    "avatarSet", "set1",
                    "modoJuego", modo,
                    "puntaje", profile.getPuntajeAcumulado(),
                    "aciertos", profile.getPartidasGanadas(),
                    "totalPreguntas", profile.getPartidasJugadas(),
                    "fechaRegistro", ""));
        }

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("periodo", periodo);
        result.put("modoJuego", modo);
        result.put("totalJugadores", profiles.size());
        result.put("topJugadores", top);
        result.put("posicionUsuarioActual", null);
        return ResponseEntity.ok(result);
    }
}
