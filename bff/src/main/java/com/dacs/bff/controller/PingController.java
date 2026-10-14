package com.dacs.bff.controller;

import com.dacs.bff.dto.PingResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
public class PingController {

    @GetMapping({"/ping", "/bff/ping"})
    public ResponseEntity<PingResponse> ping() {
        PingResponse response = PingResponse.builder()
                .status("UP")
                .service("dacs-bff")
                .timestamp(LocalDateTime.now())
                .build();
        return ResponseEntity.ok(response);
    }
}
