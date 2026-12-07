package com.dacs.backend.rosco;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.TestIdentity;
import com.dacs.backend.player.service.ResultadoPartidaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.springframework.security.core.context.SecurityContextHolder;
import com.dacs.backend.gamebank.repository.RoscoBankRepository;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.player.model.ResultadoPartidaEntity.ModoJuego;
import com.dacs.backend.rosco.model.LetraRoscoEntity;
import com.dacs.backend.rosco.model.ModalidadRosco;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.rosco.service.PartidaRoscoServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

class RelojRoscoTest {
    @BeforeEach void identidad() { TestIdentity.set("test"); }
    @AfterEach void limpiarIdentidad() { SecurityContextHolder.clearContext(); }
    @ParameterizedTest
    @ValueSource(ints = { 0, -1 })
    void rechazaDuracionPersistidaInvalida(int duracion) {
        PartidaRoscoEntity partida = new PartidaRoscoEntity("id", Instant.EPOCH, EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(duracion);
        var repository = mock(PartidaRoscoRepository.class);
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        var servicio = new PartidaRoscoServiceImpl(repository, Clock.systemUTC(), mock(RoscoBankRepository.class), mock(ResultadoPartidaService.class));
        assertThrows(InvalidDataException.class, () -> servicio.consultar("id"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void rechazaCantidadHistoricaQueDesbordaLaDuracion() {
        PartidaRoscoEntity partida = mock(PartidaRoscoEntity.class);
        List<LetraRoscoEntity> letras = mock(List.class);
        when(letras.size()).thenReturn(Integer.MAX_VALUE / 6 + 1);
        when(partida.getLetras()).thenReturn(letras);
        when(partida.getEstadoPartida()).thenReturn(EstadoPartida.EN_PROGRESO);
        when(partida.getIdUsuario()).thenReturn("test");
        var repository = mock(PartidaRoscoRepository.class);
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        var servicio = new PartidaRoscoServiceImpl(repository, Clock.systemUTC(), mock(RoscoBankRepository.class), mock(ResultadoPartidaService.class));
        assertThrows(InvalidDataException.class, () -> servicio.consultar("id"));
    }

    @ParameterizedTest
    @EnumSource(ModalidadRosco.class)
    void relojDeDosMinutosNoDependeDeLaCantidadDeLetras(ModalidadRosco modalidad) {
        Instant inicio = Instant.parse("2026-01-01T00:00:00Z");
        Map<String, PartidaRoscoEntity> almacen = new HashMap<>();
        PartidaRoscoRepository repository = mock(PartidaRoscoRepository.class);
        when(repository.save(any())).thenAnswer(invocation -> {
            PartidaRoscoEntity partida = invocation.getArgument(0);
            almacen.put(partida.getIdPartida(), partida);
            return partida;
        });
        when(repository.buscarConBloqueo(any())).thenAnswer(invocation ->
                Optional.ofNullable(almacen.get(invocation.getArgument(0))));
        RoscoBankRepository banco = mock(RoscoBankRepository.class);
        var servicio = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio, ZoneOffset.UTC), banco, mock(ResultadoPartidaService.class));

        var partida = servicio.iniciar(modalidad);
        assertEquals(120, partida.tiempoRestante());
        var reiniciado = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio.plusSeconds(30), ZoneOffset.UTC), banco, mock(ResultadoPartidaService.class));
        assertEquals(90, reiniciado.consultar(partida.idPartida()).tiempoRestante());
        assertEquals(120, reiniciado.iniciar(modalidad).tiempoRestante());
        reiniciado.finalizar(partida.idPartida());
        assertEquals(30, almacen.get(partida.idPartida()).getTiempoAcumuladoSegundos());

        var limite = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio.plusSeconds(119), ZoneOffset.UTC), banco, mock(ResultadoPartidaService.class));
        var segunda = servicio.iniciar(modalidad);
        assertEquals(1, limite.consultar(segunda.idPartida()).tiempoRestante());
        var agotado = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio.plusSeconds(120), ZoneOffset.UTC), banco, mock(ResultadoPartidaService.class));
        assertEquals(EstadoPartida.TIEMPO_AGOTADO, agotado.consultar(segunda.idPartida()).estadoPartida());
        assertEquals(120, almacen.get(segunda.idPartida()).getTiempoAcumuladoSegundos());
    }

    @Test
    void procesoFinalizaRevelacionEnSuInstanteSinCliente() {
        Instant pausa = Instant.parse("2026-01-01T00:00:10Z");
        var partida = new PartidaRoscoEntity("id", pausa.minusSeconds(10), EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(120);
        partida.setRevelacionIniciadaEn(pausa);
        partida.addLetra(new LetraRoscoEntity("A", "Definición", "ARCADE", EstadoLetra.ERRADA, 0));
        var repository = mock(PartidaRoscoRepository.class);
        var resultados = mock(ResultadoPartidaService.class);
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        when(repository.save(partida)).thenReturn(partida);
        var servicio = new PartidaRoscoServiceImpl(repository, Clock.fixed(pausa.plusSeconds(30), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        servicio.procesarVencimiento("id");
        assertEquals(EstadoPartida.COMPLETADA, partida.getEstadoPartida());
        verifyNoInteractions(resultados);
        assertEquals(10, partida.getTiempoAcumuladoSegundos());
    }

    @Test
    void cierreDeAbandonoQueLlegaDespuesDelVencimientoSigueEnCeroTrasUnaConsultaPosterior() {
        Instant inicio = Instant.parse("2026-01-01T00:00:00Z");
        var repository = mock(PartidaRoscoRepository.class);
        var resultados = mock(ResultadoPartidaService.class);
        var partida = new PartidaRoscoEntity("id", inicio, EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(120);
        partida.setPuntaje(100);
        partida.addLetra(new LetraRoscoEntity("A", "Definición", "ARCADE", EstadoLetra.ACTUAL, 0));
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var despues = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio.plusSeconds(150), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        var abandonada = despues.finalizar("id");
        assertEquals(EstadoPartida.FINALIZADA, abandonada.estadoPartida());
        assertEquals(0, abandonada.puntaje());
        verifyNoInteractions(resultados);
        var consultaPosterior = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio.plusSeconds(180), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        var consultada = consultaPosterior.consultar("id");
        assertEquals(EstadoPartida.FINALIZADA, consultada.estadoPartida());
        assertEquals(0, consultada.puntaje());
        verifyNoInteractions(resultados);
    }

    @Test
    void timeoutConsultadoPorClientePreservaPuntosYRegistraUnaSolaVez() {
        Instant inicio = Instant.parse("2026-01-01T00:00:00Z");
        var repository = mock(PartidaRoscoRepository.class);
        var resultados = mock(ResultadoPartidaService.class);
        var partida = new PartidaRoscoEntity("timeout", inicio, EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(120);
        partida.setPuntaje(100);
        partida.addLetra(new LetraRoscoEntity("A", "Definición", "ARCADE", EstadoLetra.ACTUAL, 0));
        when(repository.buscarConBloqueo("timeout")).thenReturn(Optional.of(partida));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(resultados.existe("timeout")).thenReturn(true);
        var exacto = new PartidaRoscoServiceImpl(repository, Clock.fixed(inicio.plusSeconds(120), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        var vencida = exacto.consultar("timeout");
        assertEquals(EstadoPartida.TIEMPO_AGOTADO, vencida.estadoPartida());
        assertEquals(100, vencida.puntaje());
        assertEquals(0, vencida.tiempoRestante());

        exacto.finalizar("timeout");
        exacto.consultar("timeout");

        verify(resultados).registrar(
                "timeout", "test", "Jugador de prueba", ModoJuego.ROSCO,
                100, 0, 1, false, inicio.plusSeconds(120));
    }

    @Test
    void cierreDuranteUltimaRevelacionEsAbandono() {
        Instant pausa = Instant.parse("2026-01-01T00:00:10Z");
        var partida = new PartidaRoscoEntity("id", pausa.minusSeconds(10), EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(120);
        partida.setRevelacionIniciadaEn(pausa);
        partida.addLetra(new LetraRoscoEntity("A", "Definición", "ARCADE", EstadoLetra.ERRADA, 0));
        var repository = mock(PartidaRoscoRepository.class);
        var resultados = mock(ResultadoPartidaService.class);
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var antes = new PartidaRoscoServiceImpl(repository, Clock.fixed(pausa.plusMillis(1799), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        assertEquals(EstadoPartida.FINALIZADA, antes.finalizar("id").estadoPartida());
        verifyNoInteractions(resultados);
        assertEquals(EstadoPartida.FINALIZADA, antes.reanudar("id").estadoPartida());
        var exacto = new PartidaRoscoServiceImpl(repository, Clock.fixed(pausa.plusMillis(1800), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        assertEquals(EstadoPartida.FINALIZADA, exacto.reanudar("id").estadoPartida());
        verifyNoInteractions(resultados);
    }

    @Test
    void cierreDuranteRevelacionConLetrasPendientesEsAbandono() {
        Instant pausa = Instant.parse("2026-01-01T00:00:10Z");
        var partida = new PartidaRoscoEntity("id", pausa.minusSeconds(10), EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(120);
        partida.setRevelacionIniciadaEn(pausa);
        partida.addLetra(new LetraRoscoEntity("A", "Definición", "ARCADE", EstadoLetra.ERRADA, 0));
        partida.addLetra(new LetraRoscoEntity("B", "Definición", "BIT", EstadoLetra.PENDIENTE, 1));
        var repository = mock(PartidaRoscoRepository.class);
        var resultados = mock(ResultadoPartidaService.class);
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var servicio = new PartidaRoscoServiceImpl(repository, Clock.fixed(pausa.plusMillis(1799), ZoneOffset.UTC),
                mock(RoscoBankRepository.class), resultados);
        assertEquals(EstadoPartida.FINALIZADA, servicio.finalizar("id").estadoPartida());
        verifyNoInteractions(resultados);
    }
}
