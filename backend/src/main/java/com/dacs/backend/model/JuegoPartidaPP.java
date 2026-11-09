package com.dacs.backend.model;

import java.util.List;

class Palabra {
    private String palabra;
    private String definicion;

    public Palabra(String palabra, String definicion) {
        this.palabra = palabra;
        this.definicion = definicion;
    }

    public String getPalabra() {
        return palabra;
    }

    public String getDefinicion() {
        return definicion;
    }
}

//enum que tenga "sin responder", "correcta" y "incorrecta"
enum EstadoRespuesta {
    SIN_RESPONDER,
    CORRECTA,
    INCORRECTA
}

//Partida PP tiene una lista de palabras.
class PartidaPP {
    private List<Palabra> palabras;

    public PartidaPP(List<Palabra> palabras) {
        this.palabras = palabras;
    }

    public List<Palabra> getPalabras() {
        return palabras;
    }
}