package com.dacs.conector.api.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "apiRobohashClient", url = "${feign.client.config.apiRobohashClient.url}")
public interface ApiRobohashClient {
	@GetMapping("/{hash}.png")
	byte[] profileImage(
			@RequestParam String hash,
			@RequestParam(required = false) String size,
			@RequestParam(required = false) String set,
			@RequestParam(required = false) String bg);
}
