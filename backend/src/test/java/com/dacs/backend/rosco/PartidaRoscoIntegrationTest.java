package com.dacs.backend.rosco;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.ModalidadRosco;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.rosco.service.BancoPalabrasRosco;
import com.dacs.backend.rosco.service.PartidaRoscoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class PartidaRoscoIntegrationTest {
    private static final List<String> LETRAS = BancoPalabrasRosco.todas().stream()
            .map(BancoPalabrasRosco.Entrada::letra)
            .toList();

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private PartidaRoscoService service;

    @Autowired
    private PartidaRoscoRepository repository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void limpiarPartidas() {
        repository.deleteAll();
    }

    @Test
    void postCreaPartidaCompletaPersistidaSinExponerLasRespuestas() throws Exception {
        String response = mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/partidas/rosco/")))
                .andExpect(jsonPath("$.letras.length()").value(25))
                .andExpect(jsonPath("$.letras[0].letra").value("A"))
                .andExpect(jsonPath("$.letras[0].definicion").value(
                        BancoPalabrasRosco.todas().get(0).definicion()))
                .andExpect(jsonPath("$.letras[0].estado").value("ACTUAL"))
                .andExpect(jsonPath("$.letras[0].palabra").doesNotExist())
                .andExpect(jsonPath("$.letras[0].letrasPista").doesNotExist())
                .andExpect(jsonPath("$.letras[0].pistaUsada").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertFalse(response.contains("\"palabra\""));
        assertEquals(1L, repository.count());
        String idPartida = objectMapper.readTree(response).get("idPartida").asText();
        assertEquals(BancoPalabrasRosco.todas(), leerPalabrasPersistidas(idPartida));
    }

    @Test
    void modalidadReducidaSeleccionaTreceLetrasEnOrdenCanonico() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.REDUCIDO);
        List<String> letras = partida.letras().stream().map(letra -> letra.letra()).toList();

        assertEquals(13, letras.size());
        assertEquals(letras.stream().sorted((a, b) -> Integer.compare(
                LETRAS.indexOf(a), LETRAS.indexOf(b))).toList(), letras);
        assertEquals(13, letras.stream().distinct().count());
        assertTrue(letras.stream().allMatch(LETRAS::contains));
        assertEquals(1L, repository.count());
        assertEquals(letras, leerPalabrasPersistidas(partida.idPartida()).stream()
                .map(BancoPalabrasRosco.Entrada::letra).toList());
    }

    @Test
    void roscoUsaAsociacionesExplicitasParaLetrasQueNoCoincidenConLaInicial() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        Map<String, String> palabrasPorLetra = Map.of(
                "Ñ", "DISEÑO",
                "U", "PAUSA",
                "X", "PIXELART",
                "Y", "BYTE");

        assertEquals(LETRAS, partida.letras().stream().map(letra -> letra.letra()).toList());
        assertEquals(BancoPalabrasRosco.todas(), leerPalabrasPersistidas(partida.idPartida()));
        palabrasPorLetra.forEach((letra, respuesta) -> assertEquals(
                respuesta,
                leerPalabrasPersistidas(partida.idPartida()).stream()
                        .filter(entrada -> entrada.letra().equals(letra))
                        .findFirst().orElseThrow().palabra()));
    }

    @Test
    void respuestaCorrectaIgnoraMayusculasYEspaciosYAsignaCienPuntos() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "  arcade  "));

        assertTrue(result.esCorrecta());
        assertEquals("ARCADE", result.palabraSolucion());
        assertEquals(100, result.puntosOtorgados());
        assertEquals(100, result.nuevoPuntaje());
        assertEquals(EstadoLetra.ACERTADA, result.nuevoEstado());
        assertEquals("B", service.consultar(partida.idPartida()).letras().get(1).letra());
    }

    @Test
    void respuestaIncorrectaNoSumaPuntos() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "respuesta incorrecta"));

        assertFalse(result.esCorrecta());
        assertEquals(0, result.puntosOtorgados());
        assertEquals(0, result.nuevoPuntaje());
        assertEquals(EstadoLetra.ERRADA, result.nuevoEstado());
    }

    @Test
    void endpointDeRespuestaMantieneSuContrato() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        String body = objectMapper.writeValueAsString(Map.of(
                "idPartida", partida.idPartida(),
                "letra", "A",
                "respuesta", "arcade"));

        mockMvc.perform(post("/partidas/rosco/respuestas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.esCorrecta").value(true))
                .andExpect(jsonPath("$.nuevoEstado").value("ACERTADA"))
                .andExpect(jsonPath("$.puntosOtorgados").value(100))
                .andExpect(jsonPath("$.nuevoPuntaje").value(100));
    }

    @Test
    @Transactional
    void pidePistaConLimiteDeTresPorPartida() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

        var pista = service.pedirPista(new SolicitarPistaRequest(partida.idPartida(), "A"));

        assertEquals(50, pista.puntajePotencial());
        assertTrue(pista.posicion() >= 0);
        assertTrue(pista.letrasReveladas().contains(pista.letraPista()));
        var entity = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(1, entity.getPistasUsadas());
        assertTrue(entity.getLetras().get(0).isPistaUsada());
    }

    @Test
    void cuartaPistaDevuelve400YConservaElLimiteDeTres() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

        for (int i = 0; i < 3; i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letraActual = estado.letras().get(estado.indiceActual()).letra();
            String solicitud = objectMapper.writeValueAsString(Map.of(
                    "idPartida", partida.idPartida(),
                    "letra", letraActual));

            mockMvc.perform(post("/partidas/rosco/pistas")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(solicitud))
                    .andExpect(status().isOk());
            service.pasar(new PasarLetraRequest(partida.idPartida(), letraActual));
        }

        PartidaRosco estado = service.consultar(partida.idPartida());
        String cuartaLetra = estado.letras().get(estado.indiceActual()).letra();
        String cuartaSolicitud = objectMapper.writeValueAsString(Map.of(
                "idPartida", partida.idPartida(),
                "letra", cuartaLetra));

        mockMvc.perform(post("/partidas/rosco/pistas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuartaSolicitud))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Se alcanzó el máximo de tres pistas por partida"));

        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(3, entity.getPistasUsadas());
    }

    @Test
    void resolverTodasLasLetrasCompletaLaPartida() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

        for (int i = 0; i < LETRAS.size(); i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letraActual = estado.letras().get(estado.indiceActual()).letra();
            var result = service.responder(new ValidarRespuestaRequest(
                    partida.idPartida(), letraActual, palabraDe(letraActual)));
            assertTrue(result.esCorrecta());
        }

        PartidaRosco completada = service.consultar(partida.idPartida());
        assertEquals(EstadoPartida.COMPLETADA, completada.estadoPartida());
        assertEquals(2500, completada.puntaje());
        assertEquals(-1, completada.indiceActual());
    }

    @Test
    void pasarPermiteUnaUnicaSegundaVueltaYFinalizaAlAgotarla() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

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
    void agotarCientoCincuentaSegundosPersisteEstadoYBloqueaAcciones() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(151));
        repository.saveAndFlush(entity);

        assertEquals(EstadoPartida.TIEMPO_AGOTADO, service.consultar(partida.idPartida()).estadoPartida());
        assertThrows(InvalidDataException.class, () -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "A", "ARCADE")));
        assertEquals(
                EstadoPartida.TIEMPO_AGOTADO,
                repository.findById(partida.idPartida()).orElseThrow().getEstadoPartida());
    }

    private String palabraDe(String letra) {
        return BancoPalabrasRosco.todas().stream()
                .filter(entrada -> entrada.letra().equals(letra))
                .findFirst()
                .orElseThrow()
                .palabra();
    }

    private List<BancoPalabrasRosco.Entrada> leerPalabrasPersistidas(String idPartida) {
        return jdbcTemplate.query(
                "select letra, palabra, definicion from letra_rosco where id_partida = ? order by orden",
                (resultSet, rowNumber) -> new BancoPalabrasRosco.Entrada(
                        resultSet.getString("letra"),
                        resultSet.getString("palabra"),
                        resultSet.getString("definicion")),
                idPartida);
    }
}
