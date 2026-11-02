package com.dacs.conector.api.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import com.dacs.conector.dto.TriviaDto;

@FeignClient(name = "apiOpentdbClient", url = "${feign.client.config.apiOpentdbClient.url}")
public interface ApiOpentdbClient {

	@GetMapping("/api.php")
	TriviaDto getPreguntas(
			@RequestParam int amount,
			@RequestParam(required = false) String category,
			@RequestParam(required = false) String difficulty,
			@RequestParam(required = false) String type);
}
