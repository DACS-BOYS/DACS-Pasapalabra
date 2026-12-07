package com.dacs.backend.trivia.model;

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
@Table(name = "partida_trivia")
public class PartidaTriviaEntity {
    @Id
    @Column(name = "id_partida", nullable = false, length = 36)
    private String idPartida;

    @Column(name = "id_usuario", updatable = false)
    private String idUsuario;

    @Column(name = "username")
    private String username;

    @Column(name = "pregunta_iniciada_en")
    private Instant preguntaIniciadaEn;

    @Column(nullable = false)
    private String categoria;

    @Column(nullable = false)
    private String dificultad;

    @Column(nullable = false)
    private int puntaje;

    @Column(name = "indice_actual", nullable = false)
    private int indiceActual;

    @Enumerated(EnumType.STRING)
    @Column(name = "estado_partida", nullable = false)
    private EstadoTrivia estadoPartida;

    @Column(name = "preguntas_acertadas", nullable = false)
    private int preguntasAcertadas;

    @Column(name = "preguntas_erradas", nullable = false)
    private int preguntasErradas;

    @Column(name = "iniciada_en", nullable = false)
    private Instant iniciadaEn;

    @OneToMany(mappedBy = "partida", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orden ASC")
    private List<PreguntaTriviaEntity> preguntas = new ArrayList<>();

    protected PartidaTriviaEntity() {}

    public PartidaTriviaEntity(
            String idPartida,
            String categoria,
            String dificultad,
            EstadoTrivia estadoPartida,
            Instant iniciadaEn) {
        this.idPartida = idPartida;
        this.categoria = categoria;
        this.dificultad = dificultad;
        this.estadoPartida = estadoPartida;
        this.iniciadaEn = iniciadaEn;
    }

    public void addPregunta(PreguntaTriviaEntity pregunta) {
        preguntas.add(pregunta);
        pregunta.setPartida(this);
    }

    public String getIdPartida() { return idPartida; }
    public String getIdUsuario() { return idUsuario; }
    public String getUsername() { return username; }
    public void asignarJugador(String idUsuario, String username) {
        this.idUsuario = idUsuario;
        this.username = username;
    }
    public Instant getPreguntaIniciadaEn() { return preguntaIniciadaEn; }
    public void setPreguntaIniciadaEn(Instant inicio) { this.preguntaIniciadaEn = inicio; }
    public String getCategoria() { return categoria; }
    public String getDificultad() { return dificultad; }
    public int getPuntaje() { return puntaje; }
    public void setPuntaje(int puntaje) { this.puntaje = puntaje; }
    public int getIndiceActual() { return indiceActual; }
    public void setIndiceActual(int indiceActual) { this.indiceActual = indiceActual; }
    public EstadoTrivia getEstadoPartida() { return estadoPartida; }
    public void setEstadoPartida(EstadoTrivia estadoPartida) { this.estadoPartida = estadoPartida; }
    public int getPreguntasAcertadas() { return preguntasAcertadas; }
    public void setPreguntasAcertadas(int preguntasAcertadas) { this.preguntasAcertadas = preguntasAcertadas; }
    public int getPreguntasErradas() { return preguntasErradas; }
    public void setPreguntasErradas(int preguntasErradas) { this.preguntasErradas = preguntasErradas; }
    public Instant getIniciadaEn() { return iniciadaEn; }
    public List<PreguntaTriviaEntity> getPreguntas() { return preguntas; }
}
