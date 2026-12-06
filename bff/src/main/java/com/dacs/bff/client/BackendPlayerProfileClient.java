package com.dacs.bff.client;

import com.dacs.bff.client.config.FeignClientConfig;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import java.util.Map;

@FeignClient(
        contextId = "backendPlayerProfileClient",
        name = "apiBackendClient",
        url = "${MS_BACKEND_URL:http://localhost:9003/backend}",
        configuration = FeignClientConfig.class
)
public interface BackendPlayerProfileClient {

    @GetMapping("/player-profiles/{idUsuario}/stats")
    BackendUserStatsResponse getStats(@PathVariable("idUsuario") String idUsuario);

    @GetMapping("/ranking/top")
    Map<String, Object> getRanking(
            @RequestParam String periodo,
            @RequestParam String modo,
            @RequestParam int limit);

    @PostMapping("/player-profiles/{idUsuario}/result")
    BackendUserStatsResponse registrarResultado(
            @PathVariable("idUsuario") String idUsuario,
            @RequestParam int puntaje,
            @RequestParam boolean ganada);

    record BackendUserStatsResponse(
            int partidasJugadas,
            int partidasGanadas,
            int puntajeAcumulado,
            Integer posicionRankingSemanal,
            Integer posicionRankingGlobal
    ) {
    }
}
