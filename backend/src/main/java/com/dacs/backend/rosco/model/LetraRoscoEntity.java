package com.dacs.backend.rosco.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "letra_rosco")
public class LetraRoscoEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_partida", nullable = false)
    private PartidaRoscoEntity partida;

    @Column(nullable = false, length = 1)
    private String letra;

    @Column(nullable = false, length = 1000)
    private String definicion;

    @Column(name = "respuesta_correcta", nullable = false, length = 255)
    private String respuestaCorrecta;

    @Column(nullable = false)
    private int longitud;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private PrefijoLetra prefijo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private EstadoLetra estado;

    @Column(name = "veces_pasada", nullable = false)
    private int vecesPasada;

    @Column(name = "pista_usada", nullable = false)
    private boolean pistaUsada;

    @Column(name = "posicion_pista")
    private Integer posicionPista;

    @Column(nullable = false)
    private int orden;

    protected LetraRoscoEntity() {
    }

    public LetraRoscoEntity(
            String letra,
            String definicion,
            String respuestaCorrecta,
            PrefijoLetra prefijo,
            EstadoLetra estado,
            int orden) {
        this.letra = letra;
        this.definicion = definicion;
        this.respuestaCorrecta = respuestaCorrecta;
        this.longitud = respuestaCorrecta.codePointCount(0, respuestaCorrecta.length());
        this.prefijo = prefijo;
        this.estado = estado;
        this.orden = orden;
    }

    void setPartida(PartidaRoscoEntity partida) {
        this.partida = partida;
    }

    public String getLetra() {
        return letra;
    }

    public String getDefinicion() {
        return definicion;
    }

    public String getRespuestaCorrecta() {
        return respuestaCorrecta;
    }

    public int getLongitud() {
        return longitud;
    }

    public PrefijoLetra getPrefijo() {
        return prefijo;
    }

    public EstadoLetra getEstado() {
        return estado;
    }

    public void setEstado(EstadoLetra estado) {
        this.estado = estado;
    }

    public int getVecesPasada() {
        return vecesPasada;
    }

    public void setVecesPasada(int vecesPasada) {
        this.vecesPasada = vecesPasada;
    }

    public boolean isPistaUsada() {
        return pistaUsada;
    }

    public void setPistaUsada(boolean pistaUsada) {
        this.pistaUsada = pistaUsada;
    }

    public Integer getPosicionPista() {
        return posicionPista;
    }

    public void setPosicionPista(Integer posicionPista) {
        this.posicionPista = posicionPista;
    }
}
