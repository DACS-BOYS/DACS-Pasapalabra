package com.dacs.backend.controller;

import com.dacs.backend.dto.PingResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;

@RestController
public class PingController {

    @GetMapping("/ping")
    public ResponseEntity<PingResponse> ping() {
        PingResponse response = PingResponse.builder()
                .status("UP")
                .service("dacs-backend")
                .timestamp(LocalDateTime.now())
                .build();
        return ResponseEntity.ok(response);
    }
}
