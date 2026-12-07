package com.dacs.conector.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.dacs.conector.api.client.ApiRandomWordClient;
import com.dacs.conector.exception.ConectorException;
import com.dacs.dtosComp.dto.PalabraDto;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@ExtendWith(MockitoExtension.class)
class RandomWordServiceImpTest {

	@Mock
	private ApiRandomWordClient apiRandomWordClient;

	private final ObjectMapper objectMapper = new ObjectMapper();
	private RandomWordServiceImp randomWordService;

	@BeforeEach
	void setUp() {
		randomWordService = new RandomWordServiceImp(apiRandomWordClient, objectMapper);
	}

	@Test
	@DisplayName("obtenerPalabra devuelve en JSON el PalabraDto entregado por apiRandomWordClient")
	void shouldReturnPalabraDtoAsJsonInObtenerPalabra() throws Exception {
		when(apiRandomWordClient.getPalabra())
				.thenReturn(new PalabraDto("Apple", "A sweet red or green fruit", "ap-uhl"));

		String json = randomWordService.obtenerPalabra();
		JsonNode node = objectMapper.readTree(json);

		assertThat(node.get("word").asText()).isEqualTo("Apple");
		assertThat(node.get("definition").asText()).isEqualTo("A sweet red or green fruit");
		assertThat(node.get("pronunciation").asText()).isEqualTo("ap-uhl");
	}

	@Test
	@DisplayName("obtenerPalabra lanza ConectorException cuando apiRandomWordClient retorna null")
	void shouldThrowConectorExceptionWhenObtenerPalabraReturnsNull() {
		when(apiRandomWordClient.getPalabra()).thenReturn(null);

		assertThatThrownBy(() -> randomWordService.obtenerPalabra())
				.isInstanceOf(ConectorException.class);
	}

	@Test
	@DisplayName("obtenerPalabras ordena alfabeticamente, deduplica iniciales y descarta palabras nulas, vacias o fuera de A-Z")
	void shouldSortAlphabeticallyDeduplicateAndDiscardInvalidWords() throws Exception {
		when(apiRandomWordClient.getPalabra()).thenReturn(
				new PalabraDto("tree", "A tall woody plant", "tree"),
				new PalabraDto("ant", "A small insect", "ant"),
				new PalabraDto("apple", "A sweet fruit", "ap-uhl"),
				null,
				new PalabraDto("   ", "Blank word", "blank"),
				new PalabraDto("123num", "Starts with digit", "num"),
				new PalabraDto("ñandu", "Starts outside A-Z", "nyan-du"),
				new PalabraDto("ocean", "Large body of salt water", "oh-shuhn"));

		String json = randomWordService.obtenerPalabras();
		JsonNode array = objectMapper.readTree(json);

		assertThat(array.isArray()).isTrue();
		assertThat(array).hasSize(3);

		List<String> words = List.of(
				array.get(0).get("word").asText(),
				array.get(1).get("word").asText(),
				array.get(2).get("word").asText());

		assertThat(words).containsExactly("ant", "ocean", "tree");
	}

	@Test
	@DisplayName("obtenerPalabras lanza ConectorException cuando ninguna palabra valida entra al pool")
	void shouldThrowConectorExceptionWhenNoValidWordEntersPool() {
		when(apiRandomWordClient.getPalabra()).thenReturn(
				new PalabraDto(null, "Null word", ""),
				new PalabraDto("   ", "Empty word", ""),
				new PalabraDto("123abc", "Digit initial", ""),
				new PalabraDto("árbol", "Non A-Z initial", ""));

		assertThatThrownBy(() -> randomWordService.obtenerPalabras())
				.isInstanceOf(ConectorException.class);

		verify(apiRandomWordClient, times(100)).getPalabra();
	}

	@Test
	@DisplayName("obtenerPalabras lanza ConectorException cuando apiRandomWordClient retorna null y el pool queda vacio")
	void shouldThrowConectorExceptionWhenClientReturnsNullAndPoolIsEmpty() {
		when(apiRandomWordClient.getPalabra()).thenReturn(null);

		assertThatThrownBy(() -> randomWordService.obtenerPalabras())
				.isInstanceOf(ConectorException.class);

		verify(apiRandomWordClient, times(100)).getPalabra();
	}

	@Test
	@DisplayName("obtenerPalabras lanza ConectorException cuando apiRandomWordClient falla y el pool queda vacio")
	void shouldThrowConectorExceptionWhenClientFailsAndPoolIsEmpty() {
		when(apiRandomWordClient.getPalabra()).thenThrow(new RuntimeException("External API error"));

		assertThatThrownBy(() -> randomWordService.obtenerPalabras())
				.isInstanceOf(ConectorException.class);

		verify(apiRandomWordClient, times(100)).getPalabra();
	}
}
