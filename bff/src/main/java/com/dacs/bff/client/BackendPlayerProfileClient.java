package com.dacs.bff.client;

import com.dacs.bff.client.config.FeignClientConfig;
import com.dacs.bff.dto.ranking.RankingResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(
        contextId = "backendPlayerProfileClient",
        name = "apiBackendClient",
        url = "${MS_BACKEND_URL:http://localhost:9003/backend}",
        configuration = FeignClientConfig.class
)
public interface BackendPlayerProfileClient {

    @GetMapping("/player-profiles/{idUsuario}/stats")
    BackendUserStatsResponse getStats(@PathVariable("idUsuario") String idUsuario);

    @GetMapping("/player-profiles/me/identity")
    IdentityResponse getIdentity();

    @PutMapping("/player-profiles/me/identity/avatar")
    IdentityResponse setAvatar(@RequestBody AvatarRequest request);

    record IdentityResponse(String username, String avatarSet) {}
    record AvatarRequest(String avatarSet) {}

    @GetMapping("/ranking/top")
    RankingResponse getRanking(
            @RequestParam String periodo,
            @RequestParam String modo,
            @RequestParam int limit);

    record BackendUserStatsResponse(
            int partidasJugadas,
            int partidasGanadas,
            int puntajeAcumulado,
            Integer posicionRankingSemanal,
            Integer posicionRankingGlobal,
            boolean historicoEstimado
    ) {
    }
}
