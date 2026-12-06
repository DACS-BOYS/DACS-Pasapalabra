package com.dacs.backend.gamebank.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(
        contextId = "backendConectorBankClient",
        name = "conectorBankClient",
        url = "${MS_CONECTOR_URL:http://localhost:9002/conector}"
)
public interface ConectorBankClient {
    @GetMapping("/api/palabra/lista")
    String obtenerPalabras();

    @GetMapping("/api/trivia")
    String obtenerTrivia(
            @RequestParam("amount") int amount,
            @RequestParam("type") String type
    );
}
