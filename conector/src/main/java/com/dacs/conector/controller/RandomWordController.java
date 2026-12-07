package com.dacs.conector.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.dacs.conector.service.RandomWordService;

@RestController
@RequestMapping("/api/palabra")
public class RandomWordController {

    private final RandomWordService randomWordService;

    public RandomWordController(RandomWordService randomWordService) {
        this.randomWordService = randomWordService;
    }

    @GetMapping
    public String getPalabra() {
        return randomWordService.obtenerPalabra();
    }

    @GetMapping("/lista")
    public String getPalabras() {
        return randomWordService.obtenerPalabras();
    }
}