package com.dacs.conector.api.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import com.dacs.conector.dto.PalabraDto;

@FeignClient(name = "apiRandomWordClient", url = "${feign.client.config.apiRandomWordClient.url}")
public interface ApiRandomWordClient {
	@GetMapping("/word")
	PalabraDto getPalabra();
}
