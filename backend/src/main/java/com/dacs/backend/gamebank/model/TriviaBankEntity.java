package com.dacs.backend.gamebank.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "banco_preguntas_trivia")
public class TriviaBankEntity {
    @Id
    @Column(name = "id_pregunta", length = 64)
    private String idPregunta;

    @Column(nullable = false, length = 32)
    private String categoria;

    @Column(nullable = false, length = 16)
    private String dificultad;

    @Column(nullable = false, length = 1500)
    private String enunciado;

    @Column(name = "opcion_correcta", nullable = false, length = 500)
    private String opcionCorrecta;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "banco_trivia_distractores", joinColumns = @JoinColumn(name = "id_pregunta"))
    @Column(name = "distractor", nullable = false, length = 500)
    private List<String> distractores = new ArrayList<>();

    @Column(name = "fuente", nullable = false, length = 16)
    private String fuente;

    protected TriviaBankEntity() {}

    public TriviaBankEntity(
            String idPregunta,
            String categoria,
            String dificultad,
            String enunciado,
            String opcionCorrecta,
            List<String> distractores,
            String fuente) {
        this.idPregunta = idPregunta;
        this.categoria = categoria;
        this.dificultad = dificultad;
        this.enunciado = enunciado;
        this.opcionCorrecta = opcionCorrecta;
        this.distractores = new ArrayList<>(distractores);
        this.fuente = fuente;
    }

    public String getIdPregunta() { return idPregunta; }
    public String getCategoria() { return categoria; }
    public String getDificultad() { return dificultad; }
    public String getEnunciado() { return enunciado; }
    public String getOpcionCorrecta() { return opcionCorrecta; }
    public List<String> getDistractores() { return distractores; }
    public String getFuente() { return fuente; }
}
