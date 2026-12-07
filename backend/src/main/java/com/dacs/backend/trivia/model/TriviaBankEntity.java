package com.dacs.backend.trivia.model;

import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.JoinColumn;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "banco_preguntas_trivia")
public class TriviaBankEntity {
    @Id
    @Column(name = "id_pregunta", length = 64)
    private String idPregunta;

    @Column(nullable = false)
    private String categoria;

    @Column(nullable = false)
    private String dificultad;

    @Column(nullable = false, length = 1500)
    private String enunciado;

    @Column(name = "opcion_correcta", nullable = false, length = 500)
    private String opcionCorrecta;

    @Column(name = "fuente", nullable = false, length = 16)
    private String fuente = "LOCAL";

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "banco_trivia_opciones", joinColumns = @JoinColumn(name = "id_pregunta"))
    @Column(name = "opcion", nullable = false, length = 500)
    private List<String> distractores = new ArrayList<>();

    protected TriviaBankEntity() {}

    public TriviaBankEntity(
            String idPregunta,
            String categoria,
            String dificultad,
            String enunciado,
            String opcionCorrecta,
            List<String> distractores) {
        this.idPregunta = idPregunta;
        this.categoria = categoria;
        this.dificultad = dificultad;
        this.enunciado = enunciado;
        this.opcionCorrecta = opcionCorrecta;
        this.distractores = new ArrayList<>(distractores);
    }

    public TriviaBankEntity(
            String idPregunta,
            String categoria,
            String dificultad,
            String enunciado,
            String opcionCorrecta,
            List<String> distractores,
            String fuente) {
        this(idPregunta, categoria, dificultad, enunciado, opcionCorrecta, distractores);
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
