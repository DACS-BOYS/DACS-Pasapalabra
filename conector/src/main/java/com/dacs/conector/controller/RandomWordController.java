package com.dacs.conector.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.dacs.conector.service.RandomWordService;
import com.dacs.dtosComp.dto.PalabraDto;

@RestController
@RequestMapping("/api/palabra")
public class RandomWordController {

    private final RandomWordService randomWordService;

    public RandomWordController(RandomWordService randomWordService) {
        this.randomWordService = randomWordService;
    }

    @GetMapping
    public PalabraDto getPalabra() {
        return randomWordService.obtenerPalabra();
    }

    @GetMapping("/lista")
    public List<String> getPalabras(@RequestParam(defaultValue = "20") int amount) {
        return randomWordService.obtenerPalabras(amount);
    }
}