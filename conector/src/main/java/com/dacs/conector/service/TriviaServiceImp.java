package com.dacs.conector.service;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import com.dacs.conector.api.client.ApiOpentdbClient;
import com.dacs.conector.dto.TriviaDto;
import com.dacs.conector.exception.ConectorException;
import com.dacs.conector.exception.ErrorEnum;

@Service 
public class TriviaServiceImp implements TriviaService {

    private final ApiOpentdbClient apiOpentdbClient;
    private static final int minAmount = 5;
    private static final int maxAmount = 10;

    public TriviaServiceImp(ApiOpentdbClient apiOpentdbClient) {
        this.apiOpentdbClient = apiOpentdbClient;
    }
    @Override
    public TriviaDto obtenerPreguntas(int amount, String category, String difficulty, String type) {
    	if (amount <= minAmount) {
    		amount = 5;
    	}
    	if (amount > maxAmount) {
    		amount = maxAmount;
    	}
    	if (!StringUtils.hasText(category)) {
    		category = null;
    	}
    	if (!StringUtils.hasText(difficulty)) {
    		difficulty = null;
    	}
    	if (!StringUtils.hasText(type)) {
    		type = null;
    	}
   
        TriviaDto trivia = apiOpentdbClient.getPreguntas(amount, category, difficulty, type);
        if (trivia == null) {
        	throw new ConectorException(ErrorEnum.ERROR_API);
    	}
        
        return trivia;
    }
}
