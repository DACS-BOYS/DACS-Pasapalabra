package com.dacs.conector.service;

public interface TriviaService {
    String obtenerPreguntas(int amount, String category, String difficulty, String type);
}