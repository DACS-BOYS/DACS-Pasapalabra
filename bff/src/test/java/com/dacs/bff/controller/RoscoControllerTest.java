package com.dacs.bff.controller;

import com.dacs.bff.dto.rosco.PartidaRoscoDto;
import com.dacs.bff.dto.rosco.ResultadoValidacionDto;
import com.dacs.bff.service.RoscoService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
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

    @MockBean
    private JwtDecoder jwtDecoder;

    @MockBean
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
                new ResultadoValidacionDto(true, "ARCADE", 100, 100, "ACERTADA", false));

        mockMvc.perform(post("/bff/api/game/rosco/validate")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idPartida\":\"partida-1\",\"letra\":\"A\",\"respuesta\":\"ARCADE\",\"conPista\":false}")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.esCorrecta").value(true))
                .andExpect(jsonPath("$.nuevoEstado").value("ACERTADA"));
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
