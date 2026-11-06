package com.dacs.conector.api.client;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import com.dacs.dtosComp.dto.PalabraDto;


@FeignClient(name = "apiRandomWordClient", url = "https://random-words-api.vercel.app/")
public interface ApiRandomWordClient {
	@GetMapping("/word")
	PalabraDto getPalabra();
}
