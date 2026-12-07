package com.dacs.bff.controller;

import com.dacs.bff.dto.rosco.PartidaRoscoDto;
import com.dacs.bff.dto.rosco.PasarLetraDto;
import com.dacs.bff.dto.rosco.PistaReveladaDto;
import com.dacs.bff.dto.rosco.ResultadoValidacionDto;
import com.dacs.bff.dto.rosco.SolicitarPistaDto;
import com.dacs.bff.dto.rosco.ValidarRespuestaDto;
import com.dacs.bff.service.RoscoService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class RoscoControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @MockitoBean
    private RoscoService roscoService;

    @Test
    @DisplayName("Iniciar Rosco sin JWT retorna 401")
    void shouldRequireAuthenticationToStartRosco() throws Exception {
        mockMvc.perform(post("/bff/api/game/rosco/start"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Iniciar Rosco con JWT funciona en ruta con /api")
    void shouldStartRoscoThroughApiRoute() throws Exception {
        when(roscoService.iniciar(anyString())).thenReturn(partida());

        mockMvc.perform(post("/bff/api/game/rosco/start")
                        .param("modalidad", "COMPLETO")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"))
                .andExpect(jsonPath("$.estadoPartida").value("EN_PROGRESO"));
    }

    @Test
    @DisplayName("Iniciar Rosco conserva modalidad REDUCIDO a través del BFF")
    void shouldPassReducedModalityToServiceThroughApiRoute() throws Exception {
        when(roscoService.iniciar("REDUCIDO")).thenReturn(partida());

        mockMvc.perform(post("/bff/api/game/rosco/start")
                        .param("modalidad", "REDUCIDO")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"));

        verify(roscoService).iniciar("REDUCIDO");
    }

    @Test
    @DisplayName("Consultar Rosco funciona en ruta sin /api después del rewrite")
    void shouldConsultRoscoThroughGatewayRewriteRoute() throws Exception {
        when(roscoService.consultar("partida-1")).thenReturn(partida());

        mockMvc.perform(get("/bff/game/rosco/partida-1")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"));
    }

    @Test
    void confirmaResultadoSoloConSesion() throws Exception {
        when(roscoService.confirmarResultado("partida-1")).thenReturn(partida());
        mockMvc.perform(post("/bff/api/game/rosco/partida-1/confirm"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/bff/api/game/rosco/partida-1/confirm").with(jwt()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.idPartida").value("partida-1"));
        verify(roscoService).confirmarResultado("partida-1");
    }

    @Test
    @DisplayName("Validar respuesta rechaza body incompleto con 400")
    void shouldValidateRequestBody() throws Exception {
        mockMvc.perform(post("/bff/api/game/rosco/validate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"\",\"letra\":\"AB\",\"respuesta\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("Validar respuesta con JWT retorna el resultado")
    void shouldReturnValidationResult() throws Exception {
        when(roscoService.responder(any())).thenReturn(
                new ResultadoValidacionDto(true, null, 100, 100, "ACERTADA", false, 120));

        mockMvc.perform(post("/bff/api/game/rosco/validate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"A\",\"respuesta\":\"ARCADE\",\"conPista\":false}")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.esCorrecta").value(true))
                .andExpect(jsonPath("$.palabraSolucion").doesNotExist())
                .andExpect(jsonPath("$.nuevoEstado").value("ACERTADA"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   "})
    void shouldForwardBlankAnswers(String respuesta) throws Exception {
        when(roscoService.responder(any())).thenReturn(
                new ResultadoValidacionDto(false, "SERVIDOR", 0, 0, "ERRADA", false, 89));

        mockMvc.perform(post("/bff/api/game/rosco/validate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"A\",\"respuesta\":\"" + respuesta + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.esCorrecta").value(false))
                .andExpect(jsonPath("$.palabraSolucion").value("SERVIDOR"));
        verify(roscoService).responder(new ValidarRespuestaDto("partida-1", "A", respuesta, false));
    }

    @Test
    void shouldRejectNullMissingAndOverlongAnswers() throws Exception {
        for (String campo : List.of("\"respuesta\":null", "", "\"respuesta\":\"" + "x".repeat(256) + "\"")) {
            String body = "{\"idPartida\":\"partida-1\",\"letra\":\"A\"" + (campo.isEmpty() ? "" : "," + campo) + "}";
            mockMvc.perform(post("/bff/api/game/rosco/validate")
                            .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        verifyNoInteractions(roscoService);
    }

    @Test
    void shouldAcceptAnswerAtLengthLimit() throws Exception {
        when(roscoService.responder(any())).thenReturn(
                new ResultadoValidacionDto(false, "SERVIDOR", 0, 0, "ERRADA", false, 89));
        String respuesta = "x".repeat(255);
        mockMvc.perform(post("/bff/api/game/rosco/validate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"A\",\"respuesta\":\"" + respuesta + "\"}"))
                .andExpect(status().isOk());
        verify(roscoService).responder(new ValidarRespuestaDto("partida-1", "A", respuesta, false));
    }

    @Test
    void shouldRevealWrongAnswerAndResume() throws Exception {
        when(roscoService.responder(any())).thenReturn(
                new ResultadoValidacionDto(false, "SERVIDOR", 0, 0, "ERRADA", false, 89));
        when(roscoService.reanudar("partida-1")).thenReturn(partida());
        mockMvc.perform(post("/bff/api/game/rosco/validate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"A\",\"respuesta\":\"mal\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.palabraSolucion").value("SERVIDOR"))
                .andExpect(jsonPath("$.tiempoRestante").value(89));
        mockMvc.perform(post("/bff/api/game/rosco/partida-1/resume")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER"))))
                .andExpect(status().isOk());
        verify(roscoService).reanudar("partida-1");
    }

    @Test
    @DisplayName("Pasar letra envía el DTO correcto y retorna partida en ruta /api")
    void shouldPassLetterThroughApiRoute() throws Exception {
        when(roscoService.pasar(new PasarLetraDto("partida-1", "A"))).thenReturn(partida());

        mockMvc.perform(post("/bff/api/game/rosco/pass")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"A\"}")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"))
                .andExpect(jsonPath("$.estadoPartida").value("EN_PROGRESO"));

        verify(roscoService).pasar(new PasarLetraDto("partida-1", "A"));
    }

    @Test
    @DisplayName("Pasar letra funciona en la ruta sin /api")
    void shouldPassLetterThroughGatewayRewriteRoute() throws Exception {
        when(roscoService.pasar(new PasarLetraDto("partida-1", "B"))).thenReturn(partida());

        mockMvc.perform(post("/bff/game/rosco/pass")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"B\"}")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"));

        verify(roscoService).pasar(new PasarLetraDto("partida-1", "B"));
    }

    @Test
    @DisplayName("Pedir pista envía el DTO correcto y retorna los campos de la pista")
    void shouldRequestHintThroughApiRoute() throws Exception {
        when(roscoService.pedirPista(new SolicitarPistaDto("partida-1", "C")))
                .thenReturn(new PistaReveladaDto("A", 0, List.of("A", "_", "_"), 50));

        mockMvc.perform(post("/bff/api/game/rosco/hint")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"C\"}")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.letraPista").value("A"))
                .andExpect(jsonPath("$.posicion").value(0))
                .andExpect(jsonPath("$.letrasReveladas[0]").value("A"))
                .andExpect(jsonPath("$.puntajePotencial").value(50));

        verify(roscoService).pedirPista(new SolicitarPistaDto("partida-1", "C"));
    }

    @Test
    @DisplayName("Pedir pista funciona en la ruta sin /api")
    void shouldRequestHintThroughGatewayRewriteRoute() throws Exception {
        when(roscoService.pedirPista(new SolicitarPistaDto("partida-1", "D")))
                .thenReturn(new PistaReveladaDto("R", 2, List.of("_", "_", "R"), 25));

        mockMvc.perform(post("/bff/game/rosco/hint")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"D\"}")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.letraPista").value("R"))
                .andExpect(jsonPath("$.posicion").value(2))
                .andExpect(jsonPath("$.puntajePotencial").value(25));

        verify(roscoService).pedirPista(new SolicitarPistaDto("partida-1", "D"));
    }

    @Test
    @DisplayName("Finalizar Rosco invoca al servicio y retorna partida por ruta /api")
    void shouldFinishRoscoThroughApiRoute() throws Exception {
        when(roscoService.finalizar("partida-1")).thenReturn(
                new PartidaRoscoDto("partida-1", 250, 0, List.of(), 26, "COMPLETADA"));

        mockMvc.perform(post("/bff/api/game/rosco/partida-1/finish")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"))
                .andExpect(jsonPath("$.puntaje").value(250))
                .andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));

        verify(roscoService).finalizar("partida-1");
    }

    @Test
    @DisplayName("Finalizar Rosco funciona en la ruta sin /api")
    void shouldFinishRoscoThroughGatewayRewriteRoute() throws Exception {
        when(roscoService.finalizar("partida-1")).thenReturn(
                new PartidaRoscoDto("partida-1", 250, 0, List.of(), 26, "COMPLETADA"));

        mockMvc.perform(post("/bff/game/rosco/partida-1/finish")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idPartida").value("partida-1"))
                .andExpect(jsonPath("$.estadoPartida").value("COMPLETADA"));

        verify(roscoService).finalizar("partida-1");
    }

    private PartidaRoscoDto partida() {
        return new PartidaRoscoDto(
                "partida-1",
                0,
                120,
                List.of(),
                0,
                "EN_PROGRESO");
    }
}
