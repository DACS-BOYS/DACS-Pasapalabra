package com.dacs.backend.rosco.service;

import com.dacs.backend.rosco.model.ModalidadRosco;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;

public final class BancoPalabrasRosco {
    private static final List<Entrada> PALABRAS = List.of(
            new Entrada("A", "ARCADE", "Máquina recreativa de videojuegos accionada por monedas, típica de los salones de los años 80 y 90."),
            new Entrada("B", "BIT", "Unidad mínima de información informática que puede tomar el valor de cero o uno."),
            new Entrada("C", "CARTUCHO", "Cartucho extraíble que contenía los juegos de muchas consolas clásicas."),
            new Entrada("D", "DONKEY", "Nombre del gorila protagonista del videojuego de Nintendo de 1981 que luego sería conocido como Donkey Kong."),
            new Entrada("E", "EMULADOR", "Programa que imita el funcionamiento de una consola u otro dispositivo en una computadora."),
            new Entrada("F", "FRAMERATE", "Tasa que indica cuántos fotogramas muestra una pantalla por segundo."),
            new Entrada("G", "GAMER", "Persona aficionada a los videojuegos, también llamada jugador o jugadora."),
            new Entrada("H", "HITBOX", "Área invisible que determina cuándo ocurre una colisión entre objetos de un videojuego."),
            new Entrada("I", "INVADER", "Invasor extraterrestre del clásico juego de disparos espaciales de Taito lanzado en 1978."),
            new Entrada("J", "JOYSTICK", "Palanca de mando direccional utilizada en máquinas arcade y videojuegos."),
            new Entrada("L", "LAG", "Retraso o latencia que dificulta jugar en línea."),
            new Entrada("M", "MULTIPLAYER", "Modalidad de juego en la que participan varias personas al mismo tiempo."),
            new Entrada("N", "NINTENDO", "Empresa japonesa de videojuegos fundada originalmente en 1889."),
            new Entrada("Ñ", "DISEÑO", "Disciplina que concibe las mecánicas, la estética y la ambientación de un videojuego."),
            new Entrada("O", "OVERCLOCK", "Técnica que aumenta la frecuencia de funcionamiento de un procesador por encima de sus valores de fábrica."),
            new Entrada("P", "PIXEL", "Unidad elemental de color que forma una imagen en una pantalla digital."),
            new Entrada("Q", "QUBIT", "Bit cuántico, unidad básica de información de la computación cuántica."),
            new Entrada("R", "RETRO", "Estilo que evoca los videojuegos y el hardware de décadas pasadas."),
            new Entrada("S", "SPRITE", "Imagen bidimensional que representa un personaje u objeto en un videojuego."),
            new Entrada("T", "TETRIS", "Videojuego de piezas geométricas descendentes creado por Alekséi Pázhitnov."),
            new Entrada("U", "PAUSA", "Interrupción temporal de una partida para detener la acción."),
            new Entrada("V", "VECTORIAL", "Tipo de imagen creada con líneas y formas geométricas, como los gráficos del juego Asteroids."),
            new Entrada("X", "PIXELART", "Estilo gráfico de los videojuegos antiguos, creado con píxeles visibles en una cuadrícula."),
            new Entrada("Y", "BYTE", "Unidad de información formada habitualmente por ocho bits."),
            new Entrada("Z", "ZELDA", "Princesa del reino de Hyrule en la saga de videojuegos The Legend of Zelda."));

    private BancoPalabrasRosco() {
    }

    public static List<Entrada> obtener(ModalidadRosco modalidad, Random random) {
        if (modalidad != ModalidadRosco.REDUCIDO) {
            return PALABRAS;
        }

        List<Entrada> mezcladas = new ArrayList<>(PALABRAS);
        Collections.shuffle(mezcladas, random);
        Set<String> letrasSeleccionadas = mezcladas.subList(0, 13).stream()
                .map(Entrada::letra)
                .collect(Collectors.toSet());
        return PALABRAS.stream()
                .filter(entrada -> letrasSeleccionadas.contains(entrada.letra()))
                .toList();
    }

    public static List<Entrada> todas() {
        return PALABRAS;
    }

    public record Entrada(String letra, String palabra, String definicion) {
    }
}
