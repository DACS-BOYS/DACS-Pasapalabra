package com.dacs.backend.player.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "player_profile_stats")
public class PlayerProfileStatsEntity {

    @Id
    @Column(name = "id_usuario", nullable = false, updatable = false)
    private String idUsuario;

    @Column(name = "partidas_jugadas", nullable = false)
    private int partidasJugadas;

    @Column(name = "partidas_ganadas", nullable = false)
    private int partidasGanadas;

    @Column(name = "puntaje_acumulado", nullable = false)
    private int puntajeAcumulado;

    @Column(name = "posicion_ranking_semanal")
    private Integer posicionRankingSemanal;

    @Column(name = "posicion_ranking_global")
    private Integer posicionRankingGlobal;

    protected PlayerProfileStatsEntity() {
    }

    public PlayerProfileStatsEntity(
            String idUsuario,
            int partidasJugadas,
            int partidasGanadas,
            int puntajeAcumulado,
            Integer posicionRankingSemanal,
            Integer posicionRankingGlobal
    ) {
        this.idUsuario = idUsuario;
        this.partidasJugadas = partidasJugadas;
        this.partidasGanadas = partidasGanadas;
        this.puntajeAcumulado = puntajeAcumulado;
        this.posicionRankingSemanal = posicionRankingSemanal;
        this.posicionRankingGlobal = posicionRankingGlobal;
    }

    public String getIdUsuario() {
        return idUsuario;
    }

    public int getPartidasJugadas() {
        return partidasJugadas;
    }

    public int getPartidasGanadas() {
        return partidasGanadas;
    }

    public int getPuntajeAcumulado() {
        return puntajeAcumulado;
    }

    public Integer getPosicionRankingSemanal() {
        return posicionRankingSemanal;
    }

    public Integer getPosicionRankingGlobal() {
        return posicionRankingGlobal;
    }

    public void setPartidasJugadas(int partidasJugadas) { this.partidasJugadas = partidasJugadas; }
    public void setPartidasGanadas(int partidasGanadas) { this.partidasGanadas = partidasGanadas; }
    public void setPuntajeAcumulado(int puntajeAcumulado) { this.puntajeAcumulado = puntajeAcumulado; }
    public void setPosicionRankingSemanal(Integer posicionRankingSemanal) { this.posicionRankingSemanal = posicionRankingSemanal; }
    public void setPosicionRankingGlobal(Integer posicionRankingGlobal) { this.posicionRankingGlobal = posicionRankingGlobal; }
}
