package com.dacs.backend.rosco;

import com.dacs.backend.rosco.dto.IniciarPartidaRoscoRequest;
import com.dacs.backend.rosco.dto.LetraRoscoRequest;
import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;
import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.model.PrefijoLetra;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.rosco.service.PartidaRoscoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PartidaRoscoIntegrationTest {
    private static final List<String> LETRAS = List.of(
            "A", "B", "C", "D", "E", "F", "G", "H", "I", "J",
            "L", "M", "N", "Ñ", "O", "P", "Q", "R", "S", "T",
            "U", "V", "X", "Y", "Z");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PartidaRoscoService service;

    @Autowired
    private PartidaRoscoRepository repository;

    @BeforeEach
    void limpiarPartidas() {
        repository.deleteAll();
    }

    @Test
    void iniciarExponeDefinicionesPeroNoLasRespuestas() throws Exception {
        String respuestaSecreta = "árbol";
        String body = objectMapper.writeValueAsString(requestWithFirstAnswer(respuestaSecreta));

        String response = mockMvc.perform(post("/partidas/rosco")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.letras.length()").value(25))
                .andExpect(jsonPath("$.letras[0].letra").value("A"))
                .andExpect(jsonPath("$.letras[0].definicion").value("Definición de A"))
                .andExpect(jsonPath("$.letras[0].estado").value("ACTUAL"))
                .andExpect(jsonPath("$.letras[0].palabra").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertFalse(response.contains(respuestaSecreta));
    }

    @Test
    void iniciarRechazaUnRoscoQueNoRespetaLasVeinticincoLetrasCanonicas() throws Exception {
        List<LetraRoscoRequest> letras = new ArrayList<>(requestWithFirstAnswer("árbol").letras());
        letras.set(1, new LetraRoscoRequest("A", "Definición", "abajo", PrefijoLetra.EMPIEZA_CON));

        mockMvc.perform(post("/partidas/rosco")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new IniciarPartidaRoscoRequest(letras))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void normalizaAcentosMayusculasYEspaciosYAsignaCienPuntos() {
        PartidaRosco partida = service.iniciar(requestWithFirstAnswer("árbol verde"));

        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "  ARBOL   VERDE ", false));

        assertTrue(result.esCorrecta());
        assertEquals("árbol verde", result.palabraSolucion());
        assertEquals(100, result.puntosOtorgados());
        assertEquals(100, result.nuevoPuntaje());
        assertEquals(EstadoLetra.ACERTADA, result.nuevoEstado());
        assertFalse(result.partidaFinalizada());
        assertEquals("B", service.consultar(partida.idPartida()).letras().get(1).letra());
    }

    @Test
    void respuestaIncorrectaNoSumaPuntos() {
        PartidaRosco partida = service.iniciar(requestWithFirstAnswer("árbol"));

        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "respuesta incorrecta", false));

        assertFalse(result.esCorrecta());
        assertEquals(0, result.puntosOtorgados());
        assertEquals(0, result.nuevoPuntaje());
        assertEquals(EstadoLetra.ERRADA, result.nuevoEstado());
    }

    @Test
    void pistaRevelaUnaLetraYLimitaElPuntajeA50() {
        PartidaRosco partida = service.iniciar(requestWithFirstAnswer("árbol"));

        var clue = service.pedirPista(new SolicitarPistaRequest(partida.idPartida(), "A"));
        assertThrows(InvalidDataException.class,
                () -> service.pedirPista(new SolicitarPistaRequest(partida.idPartida(), "A")));
        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "arbol", true));

        assertEquals("á", clue.letraPista());
        assertEquals(0, clue.posicion());
        assertEquals(List.of("á"), clue.letrasReveladas());
        assertEquals(50, clue.puntajePotencial());
        assertEquals(50, result.puntosOtorgados());
        assertEquals(50, result.nuevoPuntaje());
    }

    @Test
    void resolverTodasLasLetrasCompletaLaPartida() {
        PartidaRosco partida = service.iniciar(requestWithFirstAnswer("palabra A"));

        for (int i = 0; i < LETRAS.size(); i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letraActual = estado.letras().get(estado.indiceActual()).letra();
            var result = service.responder(new ValidarRespuestaRequest(
                    partida.idPartida(), letraActual, "palabra " + letraActual, false));
            assertTrue(result.esCorrecta());
        }

        PartidaRosco completada = service.consultar(partida.idPartida());
        assertEquals(EstadoPartida.COMPLETADA, completada.estadoPartida());
        assertEquals(2500, completada.puntaje());
        assertEquals(-1, completada.indiceActual());
    }

    @Test
    void pasarPermiteUnaUnicaSegundaVueltaYFinalizaAlAgotarla() {
        PartidaRosco partida = service.iniciar(requestWithFirstAnswer("árbol"));

        for (int i = 0; i < LETRAS.size(); i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letraActual = estado.letras().get(estado.indiceActual()).letra();
            service.pasar(new PasarLetraRequest(partida.idPartida(), letraActual));
        }

        PartidaRosco segundaVuelta = service.consultar(partida.idPartida());
        assertEquals(EstadoPartida.EN_PROGRESO, segundaVuelta.estadoPartida());
        assertEquals("A", segundaVuelta.letras().get(segundaVuelta.indiceActual()).letra());
        assertEquals(EstadoLetra.ACTUAL, segundaVuelta.letras().get(0).estado());

        for (int i = 0; i < LETRAS.size(); i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letraActual = estado.letras().get(estado.indiceActual()).letra();
            service.pasar(new PasarLetraRequest(partida.idPartida(), letraActual));
        }

        assertEquals(EstadoPartida.COMPLETADA, service.consultar(partida.idPartida()).estadoPartida());
        assertThrows(InvalidDataException.class, () -> service.pasar(
                new PasarLetraRequest(partida.idPartida(), "A")));
    }

    @Test
    void agotarCientoVeinteSegundosPersisteEstadoYBloqueaAcciones() {
        PartidaRosco partida = service.iniciar(requestWithFirstAnswer("árbol"));
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(121));
        repository.saveAndFlush(entity);

        assertEquals(EstadoPartida.TIEMPO_AGOTADO, service.consultar(partida.idPartida()).estadoPartida());
        assertThrows(InvalidDataException.class, () -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "A", "árbol", false)));
        assertEquals(
                EstadoPartida.TIEMPO_AGOTADO,
                repository.findById(partida.idPartida()).orElseThrow().getEstadoPartida());
    }

    private IniciarPartidaRoscoRequest requestWithFirstAnswer(String firstAnswer) {
        List<LetraRoscoRequest> letras = LETRAS.stream()
                .map(letra -> new LetraRoscoRequest(
                        letra,
                        "Definición de " + letra,
                        letra.equals("A") ? firstAnswer : "palabra " + letra,
                        PrefijoLetra.EMPIEZA_CON))
                .toList();
        return new IniciarPartidaRoscoRequest(letras);
    }
}
