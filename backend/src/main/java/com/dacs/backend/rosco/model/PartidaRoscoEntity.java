package com.dacs.backend.rosco.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "partida_rosco")
public class PartidaRoscoEntity {
    @Id
    @Column(name = "id_partida", nullable = false, updatable = false, length = 36)
    private String idPartida;

    @Column(nullable = false)
    private int puntaje;

    @Column(name = "iniciada_en", nullable = false)
    private Instant iniciadaEn;

    @Column(name = "indice_actual", nullable = false)
    private int indiceActual;

    @Enumerated(EnumType.STRING)
    @Column(name = "estado_partida", nullable = false, length = 24)
    private EstadoPartida estadoPartida;

    @OneToMany(mappedBy = "partida", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orden ASC")
    private List<LetraRoscoEntity> letras = new ArrayList<>();

    protected PartidaRoscoEntity() {
    }

    public PartidaRoscoEntity(String idPartida, Instant iniciadaEn, EstadoPartida estadoPartida) {
        this.idPartida = idPartida;
        this.iniciadaEn = iniciadaEn;
        this.estadoPartida = estadoPartida;
    }

    public void addLetra(LetraRoscoEntity letra) {
        letras.add(letra);
        letra.setPartida(this);
    }

    public String getIdPartida() {
        return idPartida;
    }

    public int getPuntaje() {
        return puntaje;
    }

    public void setPuntaje(int puntaje) {
        this.puntaje = puntaje;
    }

    public Instant getIniciadaEn() {
        return iniciadaEn;
    }

    public void setIniciadaEn(Instant iniciadaEn) {
        this.iniciadaEn = iniciadaEn;
    }

    public int getIndiceActual() {
        return indiceActual;
    }

    public void setIndiceActual(int indiceActual) {
        this.indiceActual = indiceActual;
    }

    public EstadoPartida getEstadoPartida() {
        return estadoPartida;
    }

    public void setEstadoPartida(EstadoPartida estadoPartida) {
        this.estadoPartida = estadoPartida;
    }

    public List<LetraRoscoEntity> getLetras() {
        return letras;
    }
}
