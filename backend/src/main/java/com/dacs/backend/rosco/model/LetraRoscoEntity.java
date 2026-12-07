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

    @Column(name = "palabra", nullable = false, length = 255)
    private String palabra;

    @Column(nullable = false)
    private int longitud;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private EstadoLetra estado;

    @Column(name = "veces_pasada", nullable = false)
    private int vecesPasada;

    @Column(nullable = false)
    private int orden;

    @Column(name = "pista_usada", nullable = false)
    private boolean pistaUsada;

    @Column(name = "posicion_pista")
    private Integer posicionPista;

    @Column(name = "letra_pista", length = 1)
    private String letraPista;

    protected LetraRoscoEntity() {
    }

    public LetraRoscoEntity(
            String letra,
            String definicion,
            String palabra,
            EstadoLetra estado,
            int orden) {
        this.letra = letra;
        this.definicion = definicion;
        this.palabra = palabra;
        this.longitud = palabra.codePointCount(0, palabra.length());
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

    public String getPalabra() {
        return palabra;
    }

    public int getLongitud() {
        return longitud;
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

    public String getLetraPista() {
        return letraPista;
    }

    public void setLetraPista(String letraPista) {
        this.letraPista = letraPista;
    }
}
