package com.dacs.backend.rosco;

import com.dacs.backend.rosco.service.BancoPalabrasRosco;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BancoPalabrasRoscoTest {
    @Test
    void contieneElBancoDeFrontendConAsociacionRespuestaYDefinicion() {
        List<BancoPalabrasRosco.Entrada> esperadas = List.of(
                new BancoPalabrasRosco.Entrada("A", "ARCADE", "Máquina recreativa de videojuegos accionada por monedas, típica de los salones de los años 80 y 90."),
                new BancoPalabrasRosco.Entrada("B", "BIT", "Unidad mínima de información informática que puede tomar el valor de cero o uno."),
                new BancoPalabrasRosco.Entrada("C", "CARTUCHO", "Cartucho extraíble que contenía los juegos de muchas consolas clásicas."),
                new BancoPalabrasRosco.Entrada("D", "DONKEY", "Nombre del gorila protagonista del videojuego de Nintendo de 1981 que luego sería conocido como Donkey Kong."),
                new BancoPalabrasRosco.Entrada("E", "EMULADOR", "Programa que imita el funcionamiento de una consola u otro dispositivo en una computadora."),
                new BancoPalabrasRosco.Entrada("F", "FRAMERATE", "Tasa que indica cuántos fotogramas muestra una pantalla por segundo."),
                new BancoPalabrasRosco.Entrada("G", "GAMER", "Persona aficionada a los videojuegos, también llamada jugador o jugadora."),
                new BancoPalabrasRosco.Entrada("H", "HITBOX", "Área invisible que determina cuándo ocurre una colisión entre objetos de un videojuego."),
                new BancoPalabrasRosco.Entrada("I", "INVADER", "Invasor extraterrestre del clásico juego de disparos espaciales de Taito lanzado en 1978."),
                new BancoPalabrasRosco.Entrada("J", "JOYSTICK", "Palanca de mando direccional utilizada en máquinas arcade y videojuegos."),
                new BancoPalabrasRosco.Entrada("L", "LAG", "Retraso o latencia que dificulta jugar en línea."),
                new BancoPalabrasRosco.Entrada("M", "MULTIPLAYER", "Modalidad de juego en la que participan varias personas al mismo tiempo."),
                new BancoPalabrasRosco.Entrada("N", "NINTENDO", "Empresa japonesa de videojuegos fundada originalmente en 1889."),
                new BancoPalabrasRosco.Entrada("Ñ", "DISEÑO", "Disciplina que concibe las mecánicas, la estética y la ambientación de un videojuego."),
                new BancoPalabrasRosco.Entrada("O", "OVERCLOCK", "Técnica que aumenta la frecuencia de funcionamiento de un procesador por encima de sus valores de fábrica."),
                new BancoPalabrasRosco.Entrada("P", "PIXEL", "Unidad elemental de color que forma una imagen en una pantalla digital."),
                new BancoPalabrasRosco.Entrada("Q", "QUBIT", "Bit cuántico, unidad básica de información de la computación cuántica."),
                new BancoPalabrasRosco.Entrada("R", "RETRO", "Estilo que evoca los videojuegos y el hardware de décadas pasadas."),
                new BancoPalabrasRosco.Entrada("S", "SPRITE", "Imagen bidimensional que representa un personaje u objeto en un videojuego."),
                new BancoPalabrasRosco.Entrada("T", "TETRIS", "Videojuego de piezas geométricas descendentes creado por Alekséi Pázhitnov."),
                new BancoPalabrasRosco.Entrada("U", "PAUSA", "Interrupción temporal de una partida para detener la acción."),
                new BancoPalabrasRosco.Entrada("V", "VECTORIAL", "Tipo de imagen creada con líneas y formas geométricas, como los gráficos del juego Asteroids."),
                new BancoPalabrasRosco.Entrada("X", "PIXELART", "Estilo gráfico de los videojuegos antiguos, creado con píxeles visibles en una cuadrícula."),
                new BancoPalabrasRosco.Entrada("Y", "BYTE", "Unidad de información formada habitualmente por ocho bits."),
                new BancoPalabrasRosco.Entrada("Z", "ZELDA", "Princesa del reino de Hyrule en la saga de videojuegos The Legend of Zelda."));

        assertEquals(esperadas, BancoPalabrasRosco.todas());
        assertEquals(25, BancoPalabrasRosco.todas().size());
        assertTrue(BancoPalabrasRosco.todas().stream()
                .allMatch(entrada -> !entrada.letra().isBlank()
                        && !entrada.palabra().isBlank()
                        && !entrada.definicion().isBlank()
                        && entrada.palabra().length() <= 255
                        && entrada.definicion().length() <= 1000));
    }

    @Test
    void modalidadReducidaEsAleatoriaDeTreceYConservaOrdenDelBanco() {
        List<BancoPalabrasRosco.Entrada> reducidas = BancoPalabrasRosco.obtener(
                com.dacs.backend.rosco.model.ModalidadRosco.REDUCIDO, new Random(23));

        assertEquals(13, reducidas.size());
        assertEquals(reducidas.stream().map(BancoPalabrasRosco.Entrada::letra).sorted((a, b) ->
                Integer.compare(indiceDe(a), indiceDe(b))).toList(),
                reducidas.stream().map(BancoPalabrasRosco.Entrada::letra).toList());
        assertEquals(13, reducidas.stream().map(BancoPalabrasRosco.Entrada::letra).distinct().count());
        assertTrue(BancoPalabrasRosco.todas().containsAll(reducidas));
        assertFalse(reducidas.isEmpty());
    }

    private int indiceDe(String letra) {
        return BancoPalabrasRosco.todas().stream()
                .map(BancoPalabrasRosco.Entrada::letra)
                .toList()
                .indexOf(letra);
    }
}
