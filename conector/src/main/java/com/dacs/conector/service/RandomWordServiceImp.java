package com.dacs.conector.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ThreadLocalRandom;
import java.util.Comparator;

import org.springframework.util.StringUtils;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.dacs.conector.api.client.ApiRandomWordClient;
import com.dacs.conector.exception.ConectorException;
import com.dacs.conector.exception.ErrorEnum;
import com.dacs.dtosComp.dto.PalabraDto;

@Service
public class RandomWordServiceImp implements RandomWordService {

    private final ApiRandomWordClient apiRandomWordClient;
    private final ObjectMapper objectMapper;
    private final Map<Character, List<PalabraDto>> poolPorLetra = new ConcurrentHashMap<>();
    private static final int minAmount = 1;
    private static final int maxAmount = 26;
    private static final int REFRESH_ATTEMPTS = 2;

    public RandomWordServiceImp(ApiRandomWordClient apiRandomWordClient, ObjectMapper objectMapper) {
        this.apiRandomWordClient = apiRandomWordClient;
        this.objectMapper = objectMapper;
    }

    @Override
    public PalabraDto obtenerPalabra() {
        PalabraDto palabraComp = apiRandomWordClient.getPalabra();
        if (palabraComp == null) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }
        return palabraComp;
    }

    @Scheduled(fixedDelay = 10000)
    public void recolectarPalabraEnBackground() {
        intentarNutrirPoolDesdeApi(1);
    }

    @Override
    public List<String> obtenerPalabras(int amount) {

        // Validamos que amount esté entre 1 y 26 (definidos arriba), uno por letra
        if (amount < minAmount) {
            amount = minAmount;
        }
        if (amount > maxAmount) {
            amount = maxAmount;
        }

        int intentos = (poolPorLetra.size() < amount) ? (amount - poolPorLetra.size() + 3) : REFRESH_ATTEMPTS;

        // Traemos palabras de la API
        intentarNutrirPoolDesdeApi(intentos);
        if (poolPorLetra.isEmpty()) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }

        // Sorteamos las letras que van a salir en esta partida
        List<Character> letrasDisponibles = new ArrayList<>(poolPorLetra.keySet());
        Collections.shuffle(letrasDisponibles);

        // De cada letra, sacamos una palabra al azar de su cajón
        int limite = Math.min(amount, letrasDisponibles.size());
        List<PalabraDto> seleccionadas = new ArrayList<>(limite);

        for (int i = 0; i < limite; i++) {
            Character letra = letrasDisponibles.get(i);
            List<PalabraDto> palabrasDeLetra = poolPorLetra.get(letra);
            if (palabrasDeLetra != null && !palabrasDeLetra.isEmpty()) {
                int randomIdx = ThreadLocalRandom.current().nextInt(palabrasDeLetra.size());
                seleccionadas.add(palabrasDeLetra.get(randomIdx));
            }
        }

        seleccionadas.sort(Comparator.comparing(p -> p.getWord().toUpperCase()));
        List<String> palabrasJson = new ArrayList<>(seleccionadas.size());
        for (PalabraDto palabraDto : seleccionadas) {
            palabrasJson.add(convertirJson(palabraDto));
        }

        return palabrasJson;
    }

    private String convertirJson(PalabraDto palabraDto) {
        try {
            return objectMapper.writeValueAsString(palabraDto);
        } catch (JsonProcessingException e) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }
    }

    private void intentarNutrirPoolDesdeApi(int intentos) {
        for (int i = 0; i < intentos; i++) {
            try {
                PalabraDto nuevaPalabra = obtenerPalabra();
                agregarAlPool(nuevaPalabra);
            } catch (Exception ex) {
                // Si obtenerPalabra() lanza excepción o la API da 429, cortamos y usamos el
                // pool
                break;
            }
        }
    }

    private void agregarAlPool(PalabraDto palabraDto) {
        if (palabraDto == null || !StringUtils.hasText(palabraDto.getWord())) {
            return;
        }
        String wordTrimmed = palabraDto.getWord().trim();
        char inicial = Character.toUpperCase(wordTrimmed.charAt(0));
        if (inicial < 'A' || inicial > 'Z') {
            return;
        }
        poolPorLetra.computeIfAbsent(inicial, k -> new CopyOnWriteArrayList<>());
        List<PalabraDto> listaLetra = poolPorLetra.get(inicial);
        boolean yaExiste = listaLetra.stream()
                .anyMatch(p -> p.getWord().equalsIgnoreCase(wordTrimmed));
        if (!yaExiste) {
            listaLetra.add(palabraDto);
        }
    }

}