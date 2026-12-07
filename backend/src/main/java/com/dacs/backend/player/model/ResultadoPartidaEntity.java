package com.dacs.backend.player.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "resultado_partida")
public class ResultadoPartidaEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "id_partida", unique = true, length = 36)
    private String idPartida;

    @Column(name = "id_usuario", nullable = false)
    private String idUsuario;

    @Column(name = "username")
    private String username;

    @Column(name = "ganada")
    private Boolean ganada;

    @Enumerated(EnumType.STRING)
    @Column(name = "modo_juego", nullable = false)
    private ModoJuego modoJuego;

    @Column(nullable = false)
    private int puntaje;

    @Column(nullable = false)
    private int aciertos;

    @Column(name = "total_preguntas", nullable = false)
    private int totalPreguntas;

    @Column(name = "jugada_en", nullable = false)
    private Instant jugadaEn;

    protected ResultadoPartidaEntity() {}

    public ResultadoPartidaEntity(
            String idUsuario,
            ModoJuego modoJuego,
            int puntaje,
            int aciertos,
            int totalPreguntas,
            Instant jugadaEn) {
        this.idUsuario = idUsuario;
        this.modoJuego = modoJuego;
        this.puntaje = puntaje;
        this.aciertos = aciertos;
        this.totalPreguntas = totalPreguntas;
        this.jugadaEn = jugadaEn;
    }

    public String getIdUsuario() { return idUsuario; }
    public String getIdPartida() { return idPartida; }
    public String getUsername() { return username; }
    public Boolean getGanada() { return ganada; }
    public ModoJuego getModoJuego() { return modoJuego; }
    public int getPuntaje() { return puntaje; }
    public int getAciertos() { return aciertos; }
    public int getTotalPreguntas() { return totalPreguntas; }
    public Instant getJugadaEn() { return jugadaEn; }

    public ResultadoPartidaEntity(String idPartida, String idUsuario, String username, ModoJuego modoJuego,
            int puntaje, int aciertos, int totalPreguntas, boolean ganada, Instant jugadaEn) {
        this(idUsuario, modoJuego, puntaje, aciertos, totalPreguntas, jugadaEn);
        this.idPartida = idPartida;
        this.username = username;
        this.ganada = ganada;
    }

    public enum ModoJuego {
        ROSCO,
        TRIVIA
    }
}
