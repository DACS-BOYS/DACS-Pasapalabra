package com.dacs.backend.rosco;

import com.dacs.backend.exception.InvalidDataException;
import com.dacs.backend.TestIdentity;
import com.dacs.backend.player.service.ResultadoPartidaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.springframework.security.core.context.SecurityContextHolder;
import com.dacs.backend.gamebank.repository.RoscoBankRepository;
import com.dacs.backend.rosco.model.EstadoLetra;
import com.dacs.backend.rosco.model.EstadoPartida;
import com.dacs.backend.rosco.model.LetraRoscoEntity;
import com.dacs.backend.rosco.model.PartidaRoscoEntity;
import com.dacs.backend.rosco.repository.PartidaRoscoRepository;
import com.dacs.backend.rosco.service.PartidaRoscoServiceImpl;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ReanudacionRoscoTest {
    @BeforeEach void identidad() { TestIdentity.set("test"); }
    @AfterEach void limpiarIdentidad() { SecurityContextHolder.clearContext(); }
    @Test
    void rechazaAntesDelLimiteYPermiteEnElLimiteExacto() {
        Instant pausa = Instant.parse("2026-01-01T00:00:10Z");
        PartidaRoscoEntity partida = new PartidaRoscoEntity("id", pausa.minusSeconds(1), EstadoPartida.EN_PROGRESO);
        partida.asignarJugador("test", "Jugador de prueba");
        partida.setDuracionSegundos(120);
        partida.addLetra(new LetraRoscoEntity("A", "Definición", "ARCADE", EstadoLetra.ERRADA, 0));
        partida.addLetra(new LetraRoscoEntity("B", "Definición", "BIT", EstadoLetra.PENDIENTE, 1));
        partida.setRevelacionIniciadaEn(pausa);
        PartidaRoscoRepository repository = mock(PartidaRoscoRepository.class);
        when(repository.buscarConBloqueo("id")).thenReturn(Optional.of(partida));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        RoscoBankRepository banco = mock(RoscoBankRepository.class);
        var temprano = new PartidaRoscoServiceImpl(repository, Clock.fixed(pausa.plusMillis(1799), ZoneOffset.UTC), banco, mock(ResultadoPartidaService.class));

        assertThrows(InvalidDataException.class, () -> temprano.reanudar("id"));
        assertEquals(pausa, partida.getRevelacionIniciadaEn());
        assertEquals(0, partida.getIndiceActual());

        var justo = new PartidaRoscoServiceImpl(repository, Clock.fixed(pausa.plusMillis(1800), ZoneOffset.UTC), banco, mock(ResultadoPartidaService.class));
        var reanudada = justo.reanudar("id");
        assertEquals(1, reanudada.indiceActual());
        assertEquals(119, reanudada.tiempoRestante());
    }
}
