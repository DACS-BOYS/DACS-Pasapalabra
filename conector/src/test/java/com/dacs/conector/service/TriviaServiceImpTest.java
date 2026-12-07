package com.dacs.conector.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.dacs.conector.api.client.ApiOpentdbClient;
import com.dacs.conector.exception.ConectorException;
import com.dacs.dtosComp.dto.TriviaDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class TriviaServiceImpTest {

	@Mock
	private ApiOpentdbClient apiOpentdbClient;

	private final ObjectMapper objectMapper = new ObjectMapper();
	private TriviaServiceImp triviaService;

	@BeforeEach
	void setUp() {
		triviaService = new TriviaServiceImp(apiOpentdbClient, objectMapper);
	}

	@Test
	@DisplayName("Devuelve response_code y results en ingles tal como llegan de apiOpentdbClient")
	void shouldReturnEnglishQuestionsAndAnswersFromClient() throws Exception {
		TriviaDto.PreguntaDto pregunta = new TriviaDto.PreguntaDto();
		pregunta.setCategory("Science & Nature");
		pregunta.setDifficulty("easy");
		pregunta.setType("multiple");
		pregunta.setQuestion("What is the chemical symbol for water?");
		pregunta.setCorrectAnswer("H2O");
		pregunta.setIncorrectAnswers(List.of("CO2", "O2", "NaCl"));

		TriviaDto dto = new TriviaDto(0, List.of(pregunta));
		when(apiOpentdbClient.getPreguntas(7, "17", "easy", "multiple")).thenReturn(dto);

		String json = triviaService.obtenerPreguntas(7, "17", "easy", "multiple");
		JsonNode root = objectMapper.readTree(json);
		JsonNode first = root.get("results").get(0);

		assertThat(root.get("response_code").asInt()).isEqualTo(0);
		assertThat(first.get("category").asText()).isEqualTo("Science & Nature");
		assertThat(first.get("difficulty").asText()).isEqualTo("easy");
		assertThat(first.get("type").asText()).isEqualTo("multiple");
		assertThat(first.get("question").asText()).isEqualTo("What is the chemical symbol for water?");
		assertThat(first.get("correct_answer").asText()).isEqualTo("H2O");
		assertThat(first.get("incorrect_answers")).hasSize(3);
		assertThat(first.get("incorrect_answers").get(0).asText()).isEqualTo("CO2");
		verify(apiOpentdbClient).getPreguntas(7, "17", "easy", "multiple");
	}

	@Test
	@DisplayName("Normaliza amount menor o igual a 5 a 5 y mayor a 10 a 10")
	void shouldNormalizeAmountBounds() throws Exception {
		TriviaDto dto = new TriviaDto(0, List.of());
		when(apiOpentdbClient.getPreguntas(5, "9", "medium", "multiple")).thenReturn(dto);
		when(apiOpentdbClient.getPreguntas(10, "9", "medium", "multiple")).thenReturn(dto);

		triviaService.obtenerPreguntas(2, "9", "medium", "multiple");
		triviaService.obtenerPreguntas(15, "9", "medium", "multiple");

		verify(apiOpentdbClient).getPreguntas(5, "9", "medium", "multiple");
		verify(apiOpentdbClient).getPreguntas(10, "9", "medium", "multiple");
	}

	@Test
	@DisplayName("Normaliza strings vacios o en blanco de category, difficulty y type a null")
	void shouldNormalizeBlankFilterStringsToNull() throws Exception {
		TriviaDto dto = new TriviaDto(1, List.of());
		when(apiOpentdbClient.getPreguntas(5, null, null, null)).thenReturn(dto);

		String json = triviaService.obtenerPreguntas(5, "", "   ", "");
		JsonNode root = objectMapper.readTree(json);

		assertThat(root.get("response_code").asInt()).isEqualTo(1);
		assertThat(root.get("results")).isEmpty();
		verify(apiOpentdbClient).getPreguntas(5, null, null, null);
	}

	@Test
	@DisplayName("Lanza ConectorException cuando apiOpentdbClient retorna null")
	void shouldThrowConectorExceptionWhenClientReturnsNull() {
		when(apiOpentdbClient.getPreguntas(5, null, null, null)).thenReturn(null);

		assertThatThrownBy(() -> triviaService.obtenerPreguntas(5, null, null, null))
				.isInstanceOf(ConectorException.class);
	}
}
