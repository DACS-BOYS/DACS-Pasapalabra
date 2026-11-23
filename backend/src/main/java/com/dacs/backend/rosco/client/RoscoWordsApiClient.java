package com.dacs.backend.rosco.client;

import com.dacs.backend.exception.UpstreamServiceException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.util.List;

@Component
public class RoscoWordsApiClient {
    private static final String CONFIGURATION_ERROR =
            "La URL de la API de palabras del rosco no está configurada";
    private static final String UPSTREAM_ERROR =
            "No se pudieron obtener las palabras para iniciar el rosco";

    private final RestTemplate restTemplate;
    private final String apiUrl;

    public RoscoWordsApiClient(
            RestTemplate restTemplate,
            @Value("${rosco.words.api-url:}") String apiUrl) {
        this.restTemplate = restTemplate;
        this.apiUrl = apiUrl;
    }

    public List<RoscoWord> obtenerPalabras() {
        return obtenerPalabras("palabras");
    }

    public List<RoscoWord> obtenerPalabrasReducidas() {
        return obtenerPalabras("palabras reducidas");
    }

    private List<RoscoWord> obtenerPalabras(String tipoConsulta) {
        if (apiUrl == null || apiUrl.isBlank()) {
            throw new UpstreamServiceException(CONFIGURATION_ERROR);
        }

        try {
            var response = restTemplate.exchange(
                    URI.create(apiUrl),
                    HttpMethod.GET,
                    null,
                    new ParameterizedTypeReference<List<RoscoWord>>() {
                    });
            if (response.getBody() == null) {
                throw new UpstreamServiceException(UPSTREAM_ERROR + ": respuesta vacía");
            }
            return response.getBody();
        } catch (RestClientException | IllegalArgumentException ex) {
            throw new UpstreamServiceException(UPSTREAM_ERROR + ": " + tipoConsulta, ex);
        }
    }
}
