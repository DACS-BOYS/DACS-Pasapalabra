package com.dacs.bff.client;

import com.dacs.bff.client.config.FeignClientConfig;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(
        contextId = "backendPlayerProfileClient",
        name = "apiBackendClient",
        url = "${MS_BACKEND_URL:http://localhost:9003/backend}",
        configuration = FeignClientConfig.class
)
public interface BackendPlayerProfileClient {

    @GetMapping("/player-profiles/{idUsuario}/stats")
    BackendUserStatsResponse getStats(@PathVariable("idUsuario") String idUsuario);

    record BackendUserStatsResponse(
            int partidasJugadas,
            int partidasGanadas,
            int puntajeAcumulado,
            Integer posicionRankingSemanal,
            Integer posicionRankingGlobal
    ) {
    }
}
