package com.dacs.conector.controller;

import com.dacs.conector.service.RobohashService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/hash")
public class RobohashController {

    private final RobohashService robohashService;

    public RobohashController(RobohashService robohashService) {
        this.robohashService = robohashService;
    }

    @GetMapping(value = "/{text}", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> getAvatar(
            @PathVariable String text,
            @RequestParam(required = false) String set,
            @RequestParam(required = false) String bgset,
            @RequestParam(required = false) String size) {
        
        byte[] imageBytes = robohashService.obtenerAvatar(text, set, bgset, size);

        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).body(imageBytes);
    }
}