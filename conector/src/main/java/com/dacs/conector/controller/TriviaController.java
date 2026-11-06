package com.dacs.conector.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.dacs.conector.service.TriviaService;
import com.dacs.dtosComp.dto.TriviaDto;

@RestController
@RequestMapping("/api/trivia")
public class TriviaController {

    private final TriviaService triviaService;

    public TriviaController(TriviaService triviaService) {
        this.triviaService = triviaService;
    }
    
    @GetMapping
    public TriviaDto getTrivia(
            @RequestParam int amount,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String type) {
        return triviaService.obtenerPreguntas(amount, category, difficulty, type);
    }
}