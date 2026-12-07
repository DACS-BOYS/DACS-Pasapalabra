package com.dacs.conector.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Comparator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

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
    private static final Logger log = LoggerFactory.getLogger(RandomWordServiceImp.class);

    private final ApiRandomWordClient apiRandomWordClient;
    private final ObjectMapper objectMapper;
    private final Map<Character, PalabraDto> poolPorLetra = new ConcurrentHashMap<>();
    private static final int MAX_LETRAS = 26;
    private static final int REFRESH_ATTEMPTS = 100;

    public RandomWordServiceImp(ApiRandomWordClient apiRandomWordClient, ObjectMapper objectMapper) {
        this.apiRandomWordClient = apiRandomWordClient;
        this.objectMapper = objectMapper;
    }

    private PalabraDto obtenerPalabraDto() {
        PalabraDto palabraComp = apiRandomWordClient.getPalabra();
        if (palabraComp == null) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }
        return palabraComp;
    }

    @Override
    public String obtenerPalabra() {
        PalabraDto palabraComp = obtenerPalabraDto();
        return convertirJson(palabraComp);
    }

    @Scheduled(fixedDelay = 10000)
    public void recolectarPalabraEnBackground() {
        if (poolPorLetra.size() >= MAX_LETRAS) {
            return;
        }
        intentarNutrirPoolDesdeApi(1);
    }

    @Override
    public String obtenerPalabras() {

        if (poolPorLetra.size() < MAX_LETRAS) {
            intentarNutrirPoolDesdeApi(REFRESH_ATTEMPTS);
        }

        if (poolPorLetra.isEmpty()) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }

        List<PalabraDto> seleccionadas = new ArrayList<>(poolPorLetra.values());
        poolPorLetra.clear();

        seleccionadas.sort(Comparator.comparing(p -> p.getWord().toUpperCase()));
        return convertirJson(seleccionadas);
    }

    private String convertirJson(Object data) {
        try {
            return objectMapper.writeValueAsString(data);
        } catch (JsonProcessingException e) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }
    }

    private void intentarNutrirPoolDesdeApi(int intentos) {
        for (int i = 0; i < intentos; i++) {
            if (poolPorLetra.size() >= MAX_LETRAS) {
                break;
            }
            try {
                PalabraDto nuevaPalabra = obtenerPalabraDto();
                agregarAlPool(nuevaPalabra);
            }
            catch (Exception e) {
                log.warn("No se pudo obtener una palabra externa (intento {}/{}): {}",
                        i + 1, intentos, e.getMessage());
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
        poolPorLetra.putIfAbsent(inicial, palabraDto);
    }

}