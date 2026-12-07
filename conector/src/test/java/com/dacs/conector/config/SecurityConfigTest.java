package com.dacs.conector.config;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.dacs.conector.service.RandomWordService;
import com.dacs.conector.service.RobohashService;
import com.dacs.conector.service.TriviaService;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityConfigTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private TriviaService triviaService;

	@MockitoBean
	private RandomWordService randomWordService;

	@MockitoBean
	private RobohashService robohashService;

	@MockitoBean
	private JwtDecoder jwtDecoder;

	@Test
	@DisplayName("GET /api/palabra/lista sin token retorna 200 OK")
	void shouldAllowPublicAccessToPalabraListaWithoutToken() throws Exception {
		when(randomWordService.obtenerPalabras()).thenReturn("[\"alfa\",\"beta\"]");

		mockMvc.perform(get("/api/palabra/lista"))
				.andExpect(status().isOk())
				.andExpect(content().string("[\"alfa\",\"beta\"]"));

		verify(randomWordService).obtenerPalabras();
	}

	@Test
	@DisplayName("GET /api/palabra sin token retorna 200 OK")
	void shouldAllowPublicAccessToPalabraWithoutToken() throws Exception {
		when(randomWordService.obtenerPalabra()).thenReturn("[\"pasapalabra\"]");

		mockMvc.perform(get("/api/palabra"))
				.andExpect(status().isOk())
				.andExpect(content().string("[\"pasapalabra\"]"));

		verify(randomWordService).obtenerPalabra();
	}

	@Test
	@DisplayName("GET /api/hash/usuario sin token retorna 200 OK")
	void shouldAllowPublicAccessToHashWithoutToken() throws Exception {
		byte[] pngStub = new byte[] { 1, 2, 3, 4 };
		when(robohashService.obtenerAvatar("usuario", null, null, null)).thenReturn(pngStub);

		mockMvc.perform(get("/api/hash/usuario"))
				.andExpect(status().isOk())
				.andExpect(content().contentType(MediaType.IMAGE_PNG))
				.andExpect(content().bytes(pngStub));

		verify(robohashService).obtenerAvatar("usuario", null, null, null);
	}

	@Test
	@DisplayName("GET /api/trivia?amount=5&type=multiple sin token retorna 200 OK")
	void shouldAllowPublicAccessToTriviaWithoutToken() throws Exception {
		when(triviaService.obtenerPreguntas(5, null, null, "multiple"))
				.thenReturn("{\"response_code\":0,\"results\":[]}");

		mockMvc.perform(get("/api/trivia")
				.param("amount", "5")
				.param("type", "multiple"))
				.andExpect(status().isOk())
				.andExpect(content().string("{\"response_code\":0,\"results\":[]}"));

		verify(triviaService).obtenerPreguntas(5, null, null, "multiple");
	}

	@Test
	@DisplayName("GET /api/privado sin token retorna 401 Unauthorized con JSON conector_401")
	void shouldReturn401WithStructuredJsonForPrivateEndpointWithoutToken() throws Exception {
		mockMvc.perform(get("/api/privado"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
				.andExpect(jsonPath("$.status").value(401))
				.andExpect(jsonPath("$.code").value("conector_401"))
				.andExpect(jsonPath("$.description").value("Token de Keycloak requerido o invalido"))
				.andExpect(jsonPath("$.message").value("Token de Keycloak requerido o invalido"));
	}
}
