package com.dacs.backend.gamebank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "banco_palabras_rosco")
public class RoscoBankEntity {
    @Id
    @Column(length = 1)
    private String letra;

    @Column(nullable = false, length = 255)
    private String palabra;

    @Column(nullable = false, length = 1000)
    private String definicion;

    @Column(name = "fuente", nullable = false, length = 16)
    private String fuente;

    protected RoscoBankEntity() {}

    public RoscoBankEntity(String letra, String palabra, String definicion, String fuente) {
        this.letra = letra;
        this.palabra = palabra;
        this.definicion = definicion;
        this.fuente = fuente;
    }

    public String getLetra() { return letra; }
    public String getPalabra() { return palabra; }
    public String getDefinicion() { return definicion; }
    public String getFuente() { return fuente; }
}
