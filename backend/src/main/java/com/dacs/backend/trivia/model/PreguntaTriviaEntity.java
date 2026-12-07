package com.dacs.backend.trivia.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "pregunta_trivia")
public class PreguntaTriviaEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_partida")
    private PartidaTriviaEntity partida;

    @Column(name = "id_pregunta", nullable = false)
    private String idPregunta;

    @Column(nullable = false, length = 1500)
    private String enunciado;

    @Column(name = "opcion_correcta", nullable = false, length = 500)
    private String opcionCorrecta;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "pregunta_trivia_opciones", joinColumns = @JoinColumn(name = "id_pregunta_trivia"))
    @Column(name = "opcion", length = 500)
    private List<String> opciones = new ArrayList<>();

    @Column(nullable = false)
    private int orden;

    @Column(nullable = false)
    private boolean respondida;

    @Column(name = "vencida_por_servidor")
    private Boolean vencidaPorServidor;

    protected PreguntaTriviaEntity() {}

    public PreguntaTriviaEntity(
            String idPregunta,
            String enunciado,
            String opcionCorrecta,
            List<String> opciones,
            int orden) {
        this.idPregunta = idPregunta;
        this.enunciado = enunciado;
        this.opcionCorrecta = opcionCorrecta;
        this.opciones = new ArrayList<>(opciones);
        this.orden = orden;
    }

    void setPartida(PartidaTriviaEntity partida) { this.partida = partida; }
    public String getIdPregunta() { return idPregunta; }
    public String getEnunciado() { return enunciado; }
    public String getOpcionCorrecta() { return opcionCorrecta; }
    public List<String> getOpciones() { return opciones; }
    public int getOrden() { return orden; }
    public boolean isRespondida() { return respondida; }
    public void setRespondida(boolean respondida) { this.respondida = respondida; }
    public boolean isVencidaPorServidor() { return Boolean.TRUE.equals(vencidaPorServidor); }
    public void setVencidaPorServidor(boolean vencida) { this.vencidaPorServidor = vencida; }
}
