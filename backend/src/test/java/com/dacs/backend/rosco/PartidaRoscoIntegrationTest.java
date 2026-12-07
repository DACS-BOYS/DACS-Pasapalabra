package com.dacs.backend.rosco;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.TestIdentity;
import com.dacs.backend.player.service.ResultadoPartidaService;
import com.dacs.backend.player.repository.ResultadoPartidaRepository;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import com.dacs.backend.rosco.service.PartidaRoscoServiceImpl;
import com.dacs.backend.gamebank.repository.RoscoBankRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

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

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private RoscoBankRepository roscoBankRepository;
    @Autowired private ResultadoPartidaService resultados;
    @Autowired private ResultadoPartidaRepository resultadoRepository;
    @Autowired private WebApplicationContext context;

    @BeforeEach
    void limpiarPartidas() {
        TestIdentity.set("test");
        mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity())
                .defaultRequest(get("/").with(jwt().jwt(token -> token.subject("test").claim("preferred_username", "Jugador de prueba"))))
                .build();
        repository.deleteAll();
    }

    @Test
    void postCreaPartidaCompletaPersistidaSinExponerLasRespuestas() throws Exception {
        String response = mockMvc.perform(post("/partidas/rosco"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/partidas/rosco/")))
                .andExpect(jsonPath("$.letras.length()").value(24))
                .andExpect(jsonPath("$.letras[0].letra").value("A"))
                .andExpect(jsonPath("$.letras[0].definicion").value(
                        BancoPalabrasRosco.todas().get(0).definicion()))
                .andExpect(jsonPath("$.letras[0].estado").value("ACTUAL"))
                .andExpect(jsonPath("$.letras[0].palabra").doesNotExist())
                .andExpect(jsonPath("$.letras[0].letrasPista").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertFalse(response.contains("\"palabra\""));
        assertEquals(1L, repository.count());
        String idPartida = objectMapper.readTree(response).get("idPartida").asText();
        assertEquals(BancoPalabrasRosco.todas(), leerPalabrasPersistidas(idPartida));
    }

    @Test
    void modalidadReducidaSeleccionaDoceLetrasEnOrdenCanonico() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.REDUCIDO);
        List<String> letras = partida.letras().stream().map(letra -> letra.letra()).toList();

        assertEquals(12, letras.size());
        assertEquals(letras.stream().sorted((a, b) -> Integer.compare(
                LETRAS.indexOf(a), LETRAS.indexOf(b))).toList(), letras);
        assertEquals(12, letras.stream().distinct().count());
        assertTrue(letras.stream().allMatch(LETRAS::contains));
        assertEquals(1L, repository.count());
        assertEquals(letras, leerPalabrasPersistidas(partida.idPartida()).stream()
                .map(BancoPalabrasRosco.Entrada::letra).toList());
    }

    @ParameterizedTest
    @EnumSource(ModalidadRosco.class)
    void partidaPersistidaConservaTiempoAlRecrearElServicio(ModalidadRosco modalidad) {
        PartidaRosco partida = service.iniciar(modalidad);
        assertEquals(120, partida.tiempoRestante());
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(30));
        repository.saveAndFlush(entity);

        var nuevoServicio = new PartidaRoscoServiceImpl(repository, Clock.systemUTC(), roscoBankRepository, resultados);
        PartidaRosco recargada = new TransactionTemplate(transactionManager)
                .execute(status -> nuevoServicio.consultar(partida.idPartida()));
        assertTrue(recargada.tiempoRestante() >= 88 && recargada.tiempoRestante() <= 90);
        assertEquals(partida.idPartida(), recargada.idPartida());

        service.finalizar(partida.idPartida());
        long acumulado = repository.findById(partida.idPartida()).orElseThrow().getTiempoAcumuladoSegundos();
        assertTrue(acumulado >= 30 && acumulado < 33);
        assertEquals(120, service.iniciar(modalidad).tiempoRestante());
    }

    @Test
    void roscoUsaAsociacionesExplicitasParaLetrasQueNoCoincidenConLaInicial() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        Map<String, String> palabrasPorLetra = Map.of(
                "U", "PAUSE",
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
        assertEquals(null, result.palabraSolucion());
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
        assertEquals("ARCADE", result.palabraSolucion());
        assertEquals(0, service.consultar(partida.idPartida()).indiceActual());
        assertThrows(InvalidDataException.class, () -> service.pasar(new PasarLetraRequest(partida.idPartida(), "A")));
        adelantarRevelacion(partida.idPartida());
        assertEquals(1, service.reanudar(partida.idPartida()).indiceActual());
    }

    @Test
    void abandonarPartidaIncompletaDescartaPuntosYRechazaRespuestaEnVuelo() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        service.responder(new ValidarRespuestaRequest(partida.idPartida(), "A", "ARCADE"));
        assertEquals(100, service.consultar(partida.idPartida()).puntaje());

        PartidaRosco abandonada = service.finalizar(partida.idPartida());
        PartidaRosco reiterada = service.finalizar(partida.idPartida());
        assertThrows(InvalidDataException.class, () -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "B", "BIT")));

        assertEquals(EstadoPartida.FINALIZADA, abandonada.estadoPartida());
        assertEquals(0, abandonada.puntaje());
        assertEquals(EstadoPartida.FINALIZADA, reiterada.estadoPartida());
        assertEquals(0, reiterada.puntaje());
        assertEquals(EstadoPartida.FINALIZADA, service.consultar(partida.idPartida()).estadoPartida());
        assertEquals(0, service.consultar(partida.idPartida()).puntaje());
        assertFalse(resultadoRepository.existsByIdPartida(partida.idPartida()));
    }

    @Test
    void abandonarUnaPartidaCompletadaConservaPuntajeYResultadoUnico() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        for (BancoPalabrasRosco.Entrada palabra : leerPalabrasPersistidas(partida.idPartida())) {
            service.responder(new ValidarRespuestaRequest(partida.idPartida(), palabra.letra(), palabra.palabra()));
        }
        PartidaRosco completada = service.consultar(partida.idPartida());
        assertEquals(EstadoPartida.COMPLETADA, completada.estadoPartida());
        assertEquals(2400, completada.puntaje());
        assertTrue(resultadoRepository.existsByIdPartida(partida.idPartida()));

        PartidaRosco reiterada = service.finalizar(partida.idPartida());

        assertEquals(EstadoPartida.COMPLETADA, reiterada.estadoPartida());
        assertEquals(2400, reiterada.puntaje());
        assertEquals(1, resultadoRepository.findAllByIdPartida(partida.idPartida()).size());
    }

    @Test
    void abandonoExplicitoDespuesDelVencimientoNoRegistraUnResultadoNuevo() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        service.responder(new ValidarRespuestaRequest(partida.idPartida(), "A", "ARCADE"));
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(entity.getDuracionSegundos()));
        repository.saveAndFlush(entity);

        PartidaRosco abandonada = service.finalizar(partida.idPartida());
        PartidaRosco reiterada = service.finalizar(partida.idPartida());

        assertEquals(EstadoPartida.FINALIZADA, abandonada.estadoPartida());
        assertEquals(0, abandonada.puntaje());
        assertEquals(EstadoPartida.FINALIZADA, reiterada.estadoPartida());
        assertEquals(0, reiterada.puntaje());
        assertFalse(resultadoRepository.existsByIdPartida(partida.idPartida()));
    }

    @Test
    void respuestaTardiaRechazadaNoRegistraTimeoutAntesDeUnAbandonoPosterior() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        service.responder(new ValidarRespuestaRequest(partida.idPartida(), "A", "ARCADE"));
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(entity.getDuracionSegundos() + 1));
        repository.saveAndFlush(entity);

        assertThrows(InvalidDataException.class, () -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "B", "BIT")));

        PartidaRoscoEntity vencida = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(EstadoPartida.TIEMPO_AGOTADO, vencida.getEstadoPartida());
        assertEquals(100, vencida.getPuntaje());
        assertFalse(resultadoRepository.existsByIdPartida(partida.idPartida()));

        PartidaRosco abandonada = service.finalizar(partida.idPartida());

        assertEquals(EstadoPartida.FINALIZADA, abandonada.estadoPartida());
        assertEquals(0, abandonada.puntaje());
        assertFalse(resultadoRepository.existsByIdPartida(partida.idPartida()));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   "})
    void respuestaVaciaOConEspaciosRevelaYPausa(String respuesta) throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        String body = objectMapper.writeValueAsString(Map.of(
                "idPartida", partida.idPartida(), "letra", "A", "respuesta", respuesta));

        mockMvc.perform(post("/partidas/rosco/respuestas")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.esCorrecta").value(false))
                .andExpect(jsonPath("$.palabraSolucion").value("ARCADE"))
                .andExpect(jsonPath("$.nuevoEstado").value("ERRADA"))
                .andExpect(jsonPath("$.puntosOtorgados").value(0));
        TestIdentity.set("test");
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(1, entity.getPalabrasIncorrectas());
        assertEquals(0, service.consultar(partida.idPartida()).indiceActual());
        assertThrows(InvalidDataException.class, () -> service.pasar(new PasarLetraRequest(partida.idPartida(), "A")));
        adelantarRevelacion(partida.idPartida());
        assertEquals(1, service.reanudar(partida.idPartida()).indiceActual());
    }

    @Test
    void respuestaNulaAusenteOExcesivaEsInvalidaSinAlterarLaPartida() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        for (String campo : List.of("\"respuesta\":null", "", "\"respuesta\":\"" + "x".repeat(256) + "\"")) {
            String body = "{\"idPartida\":\"" + partida.idPartida() + "\",\"letra\":\"A\""
                    + (campo.isEmpty() ? "" : "," + campo) + "}";
            mockMvc.perform(post("/partidas/rosco/respuestas")
                            .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        TestIdentity.set("test");
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(0, entity.getIntentos());
        assertEquals(0, entity.getPalabrasIncorrectas());
        assertEquals(EstadoLetra.ACTUAL, service.consultar(partida.idPartida()).letras().get(0).estado());
    }

    @Test
    void respuestaDe255CaracteresEsAceptada() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        String body = objectMapper.writeValueAsString(Map.of(
                "idPartida", partida.idPartida(), "letra", "A", "respuesta", "x".repeat(255)));
        mockMvc.perform(post("/partidas/rosco/respuestas")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.esCorrecta").value(false));
    }

    @Test
    void revelacionSoloPausaDuranteSuDuracionAunqueClienteDesaparezca() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        service.responder(new ValidarRespuestaRequest(partida.idPartida(), "A", "mal"));
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(entity.getIniciadaEn().minusSeconds(200));
        entity.setRevelacionIniciadaEn(entity.getRevelacionIniciadaEn().minusSeconds(200));
        repository.saveAndFlush(entity);
        var nuevoServicio = new PartidaRoscoServiceImpl(repository, Clock.systemUTC(), roscoBankRepository, resultados);
        PartidaRosco agotada = new TransactionTemplate(transactionManager)
                .execute(status -> nuevoServicio.consultar(partida.idPartida()));
        assertEquals(EstadoPartida.TIEMPO_AGOTADO, agotada.estadoPartida());
        assertEquals(0, agotada.tiempoRestante());
        assertEquals(EstadoPartida.TIEMPO_AGOTADO, service.reanudar(partida.idPartida()).estadoPartida());
    }

    @Test
    void ultimaRespuestaIncorrectaRegistraResultadoSinOmitirLaRevelacion() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        for (int i = 0; i < LETRAS.size() - 1; i++) {
            PartidaRosco estado = service.consultar(partida.idPartida());
            String letra = estado.letras().get(estado.indiceActual()).letra();
            service.responder(new ValidarRespuestaRequest(partida.idPartida(), letra, palabraDe(letra)));
        }
        PartidaRosco estado = service.consultar(partida.idPartida());
        String ultima = estado.letras().get(estado.indiceActual()).letra();
        var resultado = service.responder(new ValidarRespuestaRequest(partida.idPartida(), ultima, "mal"));
        assertTrue(resultado.partidaFinalizada());
        assertEquals(palabraDe(ultima), resultado.palabraSolucion());
        assertEquals(EstadoPartida.COMPLETADA, service.consultar(partida.idPartida()).estadoPartida());
        assertThrows(InvalidDataException.class, () -> service.reanudar(partida.idPartida()));
        adelantarRevelacion(partida.idPartida());
        assertEquals(EstadoPartida.COMPLETADA, service.reanudar(partida.idPartida()).estadoPartida());
    }

    @Test
    void accionesSimultaneasSoloProcesanUnaRespuestaYUnaReanudacion() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        assertEquals(1, ejecutarSimultaneamente(() -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "A", "mal"))));
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        assertEquals(1, entity.getIntentos());
        assertEquals(1, entity.getPalabrasIncorrectas());
        assertEquals(0, service.consultar(partida.idPartida()).indiceActual());
        adelantarRevelacion(partida.idPartida());
        assertEquals(1, ejecutarSimultaneamente(() -> service.reanudar(partida.idPartida())));
        assertEquals(1, service.consultar(partida.idPartida()).indiceActual());
    }

    @Test
    void accionesEsperanElBloqueoTransaccionalDeLaPartida() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        CountDownLatch bloqueado = new CountDownLatch(1);
        CountDownLatch liberar = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            Future<?> titular = executor.submit(() -> new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
                repository.buscarConBloqueo(partida.idPartida()).orElseThrow();
                bloqueado.countDown();
                try {
                    if (!liberar.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Sin liberación");
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    throw new IllegalStateException(e);
                }
            }));
            try {
                assertTrue(bloqueado.await(5, TimeUnit.SECONDS));
                CountDownLatch iniciado = new CountDownLatch(1);
                Future<?> accion = executor.submit(() -> {
                    TestIdentity.set("test");
                    iniciado.countDown();
                    service.pasar(new PasarLetraRequest(partida.idPartida(), "A"));
                });
                assertTrue(iniciado.await(5, TimeUnit.SECONDS));
                assertThrows(TimeoutException.class, () -> accion.get(300, TimeUnit.MILLISECONDS));
                liberar.countDown();
                accion.get(5, TimeUnit.SECONDS);
                titular.get(5, TimeUnit.SECONDS);
                assertEquals(1, service.consultar(partida.idPartida()).indiceActual());
            } finally {
                liberar.countDown();
            }
        }
    }

    @Test
    void endpointRechazaReanudacionPrematura() throws Exception {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        service.responder(new ValidarRespuestaRequest(partida.idPartida(), "A", "mal"));
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setRevelacionIniciadaEn(Instant.now().plusSeconds(5));
        repository.saveAndFlush(entity);
        mockMvc.perform(post("/partidas/rosco/{idPartida}/reanudar", partida.idPartida()))
                .andExpect(status().isBadRequest());
        assertEquals(0, repository.findById(partida.idPartida()).orElseThrow().getIndiceActual());
    }

    private int ejecutarSimultaneamente(Runnable accion) throws Exception {
        try (var executor = Executors.newFixedThreadPool(2)) {
            CountDownLatch listos = new CountDownLatch(2);
            CountDownLatch inicio = new CountDownLatch(1);
            var tarea = (java.util.concurrent.Callable<Boolean>) () -> {
                TestIdentity.set("test");
                listos.countDown();
                if (!inicio.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Sin inicio");
                try {
                    accion.run();
                    return true;
                } catch (InvalidDataException e) {
                    return false;
                }
            };
            Future<Boolean> primero = executor.submit(tarea);
            Future<Boolean> segundo = executor.submit(tarea);
            assertTrue(listos.await(5, TimeUnit.SECONDS));
            inicio.countDown();
            return (primero.get(10, TimeUnit.SECONDS) ? 1 : 0) + (segundo.get(10, TimeUnit.SECONDS) ? 1 : 0);
        }
    }

    private void adelantarRevelacion(String idPartida) {
        PartidaRoscoEntity entity = repository.findById(idPartida).orElseThrow();
        entity.setIniciadaEn(entity.getIniciadaEn().minusSeconds(2));
        entity.setRevelacionIniciadaEn(entity.getRevelacionIniciadaEn().minusSeconds(2));
        repository.saveAndFlush(entity);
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
            TestIdentity.set("test");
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
        assertEquals(2400, completada.puntaje());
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
    void agotarDosMinutosPersisteEstadoYBloqueaAcciones() {
        PartidaRosco partida = service.iniciar(ModalidadRosco.COMPLETO);
        PartidaRoscoEntity entity = repository.findById(partida.idPartida()).orElseThrow();
        entity.setIniciadaEn(Instant.now().minusSeconds(121));
        repository.saveAndFlush(entity);

        assertEquals(EstadoPartida.TIEMPO_AGOTADO, service.consultar(partida.idPartida()).estadoPartida());
        assertThrows(InvalidDataException.class, () -> service.responder(
                new ValidarRespuestaRequest(partida.idPartida(), "A", "ARCADE")));
        assertEquals(
                EstadoPartida.TIEMPO_AGOTADO,
                repository.findById(partida.idPartida()).orElseThrow().getEstadoPartida());
        assertEquals(120, repository.findById(partida.idPartida()).orElseThrow().getTiempoAcumuladoSegundos());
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
