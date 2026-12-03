package com.dacs.backend.rosco;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.rosco.client.RoscoWord;
import com.dacs.backend.rosco.dto.PasarLetraRequest;
import com.dacs.backend.rosco.dto.PartidaRosco;
import com.dacs.backend.rosco.dto.SolicitarPistaRequest;
import com.dacs.backend.rosco.dto.ValidarRespuestaRequest;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.ModalidadRosco;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.rosco.service.PartidaRoscoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseActions;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.containsString;

@SpringBootTest(properties = "rosco.words.api-url=http://rosco.test:9002/api/palabra/lista")
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PartidaRoscoIntegrationTest {
    private static final String API_URL = "http://rosco.test:9002/api/palabra/lista";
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

    @Autowired
    private RestTemplate roscoRestTemplate;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping handlerMapping;

    private MockRestServiceServer upstream;

    @BeforeAll
    void mockUpstreamHttp() {
        upstream = MockRestServiceServer.bindTo(roscoRestTemplate).build();
    }

    @BeforeEach
    void limpiarPartidasYMocks() {
        repository.deleteAll();
        service.limpiarCacheRosco();
        upstream.reset();
    }

    @Test
    void postSinBodyCreaPartida201ConLocation() throws Exception {
        responderCon(List.of(
                new RoscoWord("Árbol", "A tree"),
                new RoscoWord("barco", "A boat")));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/partidas/rosco/")))
                .andExpect(jsonPath("$.letras.length()").value(2))
                .andExpect(jsonPath("$.letras[0].letra").value("A"))
                .andExpect(jsonPath("$.letras[0].definicion").value("A tree"))
                .andExpect(jsonPath("$.letras[0].longitud").value(5))
                .andExpect(jsonPath("$.letras[1].letra").value("B"))
                .andExpect(jsonPath("$.letras[1].estado").value("PENDIENTE"));

        assertEquals(1L, repository.count());
        upstream.verify();
    }

    @Test
    void conservaOrdenListaParcialInicialesDuplicadasYDefinicionesEnIngles() {
        responderCon(List.of(
                new RoscoWord("árbol", "tree"),
                new RoscoWord("Ñandú", "large flightless bird"),
                new RoscoWord("nube", "cloud"),
                new RoscoWord("Álamo", "poplar")));

        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);

        assertEquals(List.of("A", "Ñ", "N", "A"),
                partida.letras().stream().map(letra -> letra.letra()).toList());
        assertEquals(List.of("tree", "large flightless bird", "cloud", "poplar"),
                partida.letras().stream().map(letra -> letra.definicion()).toList());
        assertEquals(4, partida.letras().size());
        upstream.verify();
    }

    @Test
    void modalidadReducidaGeneraUnSubconjuntoValidoMenorQueElRoscoCompleto() {
        List<RoscoWord> palabrasOriginales = palabrasConPrimera("árbol");
        responderCon(palabrasOriginales);

        PartidaRosco partida = service.iniciar(ModalidadRosco.REDUCIDO);

        assertEquals(13, partida.letras().size());
        assertTrue(partida.letras().size() < LETRAS.size());
        assertEquals(
                partida.letras().size(),
                partida.letras().stream().map(letra -> letra.letra()).distinct().count());
        assertTrue(partida.letras().stream().allMatch(letra -> LETRAS.contains(letra.letra())));
        assertTrue(partida.letras().stream().allMatch(letra -> palabrasOriginales.stream()
                .anyMatch(palabra -> palabra.definition().equals("Definición de " + letra.letra()))));
        upstream.verify();
    }

    @Test
    void normalizaInicialDeAcentoDescompuestoYConservaPalabraOriginal() {
        responderCon(List.of(new RoscoWord("A\u0301rBoL", "tree")));

        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        var resultado = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "A\u0301rBoL"));

        assertEquals("A", partida.letras().get(0).letra());
        assertTrue(resultado.esCorrecta());
        assertEquals("A\u0301rBoL", resultado.palabraSolucion());
        upstream.verify();
    }

    @Test
    void iniciarRechazaListaVaciaSinPersistir() throws Exception {
        responderCon(List.of());

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.error").value("Bad Gateway"));

        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarRechazaEntradaNulaOVaciaSinPersistir() throws Exception {
        responderCon(java.util.Arrays.asList(
                new RoscoWord("árbol", "tree"),
                null));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarRechazaPalabraNulaSinPersistir() throws Exception {
        responderCon(List.of(new RoscoWord(null, "definition")));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarRechazaDefinicionNulaSinPersistir() throws Exception {
        responderCon(List.of(new RoscoWord("word", null)));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarRechazaPalabraODefinicionVaciaSinPersistir() throws Exception {
        responderCon(List.of(new RoscoWord("   ", "definition")));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarRechazaDefinicionVaciaSinPersistir() throws Exception {
        responderCon(List.of(new RoscoWord("word", "  ")));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarRechazaEntradaSinInicialValidaSinPersistir() throws Exception {
        responderCon(List.of(new RoscoWord("...word", "definition")));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void respuestaNoExitosaDelUpstreamEs502SinPersistencia() throws Exception {
        esperarSolicitud().andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void fallaDeRedEs502SinPersistencia() throws Exception {
        esperarSolicitud().andRespond(withException(new IOException("network unavailable")));

        mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isBadGateway());
        assertEquals(0L, repository.count());
        upstream.verify();
    }

    @Test
    void iniciarExponeDefinicionesPeroNoLasRespuestas() throws Exception {
        String respuestaSecreta = "árbol";
        responderCon(palabrasConPrimera(respuestaSecreta));

        String response = mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.letras.length()").value(25))
                .andExpect(jsonPath("$.letras[0].letra").value("A"))
                .andExpect(jsonPath("$.letras[0].definicion").value("Definición de A"))
                .andExpect(jsonPath("$.letras[0].estado").value("ACTUAL"))
                .andExpect(jsonPath("$.letras[0].palabra").doesNotExist())
                .andExpect(jsonPath("$.letras[0].letrasPista").doesNotExist())
                .andExpect(jsonPath("$.letras[0].pistaUsada").doesNotExist())
                .andExpect(jsonPath("$.letras[0].puntosPotenciales").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertFalse(response.contains(respuestaSecreta));
        upstream.verify();
    }

    @Test
    void normalizaAcentosMayusculasYEspaciosYAsignaCienPuntos() {
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol verde");

        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "  ARBOL   VERDE "));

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
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol");

        var result = service.responder(new ValidarRespuestaRequest(
                partida.idPartida(), "A", "respuesta incorrecta"));

        assertFalse(result.esCorrecta());
        assertEquals(0, result.puntosOtorgados());
        assertEquals(0, result.nuevoPuntaje());
        assertEquals(EstadoLetra.ERRADA, result.nuevoEstado());
    }

    @Test
    void responderAceptaSolicitudSinConPistaYAsignaCienPuntos() throws Exception {
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol");
        String body = objectMapper.writeValueAsString(Map.of(
                "idPartida", partida.idPartida(),
                "letra", "A",
                "respuesta", "arbol"));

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
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol");

        var pista = service.pedirPista(new SolicitarPistaRequest(partida.idPartida(), "A"));

        assertEquals(50, pista.puntajePotencial());
        assertEquals(1, pista.posicion() >= 0 ? 1 : 0);
        assertTrue(pista.letrasReveladas().contains(pista.letraPista()));

        var entity = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(1, entity.getPistasUsadas());
        assertTrue(entity.getLetras().get(0).isPistaUsada());
    }

    @Test
    void cuartaPistaDevuelve400YConservaElLimiteDeTres() throws Exception {
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol");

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
        PartidaRosco partida = iniciarConPrimeraPalabra("A palabra");

        for (int i = 0; i < LETRAS.size(); i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letraActual = estado.letras().get(estado.indiceActual()).letra();
            var result = service.responder(new ValidarRespuestaRequest(
                    partida.idPartida(), letraActual, letraActual + " palabra"));
            assertTrue(result.esCorrecta());
        }

        PartidaRosco completada = service.consultar(partida.idPartida());
        assertEquals(EstadoPartida.COMPLETADA, completada.estadoPartida());
        assertEquals(2500, completada.puntaje());
        assertEquals(-1, completada.indiceActual());
    }

    @Test
    void pasarPermiteUnaUnicaSegundaVueltaYFinalizaAlAgotarla() {
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol");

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
        PartidaRosco partida = iniciarConPrimeraPalabra("árbol");
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(151));
        repository.saveAndFlush(entity);

        assertEquals(EstadoPartida.TIEMPO_AGOTADO, service.consultar(partida.idPartida()).estadoPartida());
        assertThrows(InvalidDataException.class, () -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "A", "árbol")));
        assertEquals(
                EstadoPartida.TIEMPO_AGOTADO,
                repository.findById(partida.idPartida()).orElseThrow().getEstadoPartida());
    }

    private PartidaRosco iniciarConPrimeraPalabra(String palabra) {
        responderCon(palabrasConPrimera(palabra));
        return service.iniciar(ModalidadRosco.COMPLETO);
    }

    private List<RoscoWord> palabrasConPrimera(String primeraPalabra) {
        return LETRAS.stream()
                .map(letra -> new RoscoWord(
                        letra.equals("A") ? primeraPalabra : letra + " palabra",
                        "Definición de " + letra))
                .toList();
    }

    private void responderCon(List<RoscoWord> palabras) {
        try {
            String body = objectMapper.writeValueAsString(palabras);
            esperarSolicitud().andRespond(withSuccess(body, MediaType.APPLICATION_JSON));
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    private ResponseActions esperarSolicitud() {
        return upstream.expect(requestTo(API_URL)).andExpect(method(HttpMethod.GET));
    }
}
