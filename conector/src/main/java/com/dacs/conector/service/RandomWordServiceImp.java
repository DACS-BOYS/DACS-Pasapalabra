package com.dacs.conector.service;

import org.springframework.stereotype.Service;
import com.dacs.conector.api.client.ApiRandomWordClient;
import com.dacs.conector.exception.ConectorException;
import com.dacs.conector.exception.ErrorEnum;
import com.dacs.dtosComp.dto.PalabraDto;

@Service
public class RandomWordServiceImp implements RandomWordService {

    private final ApiRandomWordClient apiRandomWordClient;

    public RandomWordServiceImp(ApiRandomWordClient apiRandomWordClient) {
        this.apiRandomWordClient = apiRandomWordClient;
    }

    @Override
    public PalabraDto obtenerPalabra() {
        PalabraDto palabraComp = apiRandomWordClient.getPalabra();
        if (palabraComp == null) {
            throw new ConectorException(ErrorEnum.ERROR_API);
        }
        return palabraComp;
    }
}