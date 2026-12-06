package com.dacs.conector.service;

import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import com.dacs.conector.api.client.ApiOpentdbClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.dacs.conector.exception.ConectorException;
import com.dacs.conector.exception.ErrorEnum;
import com.dacs.dtosComp.dto.TriviaDto;

@Service
public class TriviaServiceImp implements TriviaService {

	private final ApiOpentdbClient apiOpentdbClient;
	private final ObjectMapper objectMapper;

	private static final int minAmount = 5;
	private static final int maxAmount = 10;

	public TriviaServiceImp(ApiOpentdbClient apiOpentdbClient, ObjectMapper objectMapper) {
		this.apiOpentdbClient = apiOpentdbClient;
		this.objectMapper = objectMapper;
	}

	@Override
	public String obtenerPreguntas(int amount, String category, String difficulty, String type) {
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

		try {
			return objectMapper.writeValueAsString(trivia);
		} catch (JsonProcessingException e) {
			throw new ConectorException(ErrorEnum.ERROR_API);
		}
	}
}
