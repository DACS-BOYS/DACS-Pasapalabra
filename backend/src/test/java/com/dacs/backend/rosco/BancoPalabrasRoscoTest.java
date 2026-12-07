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
                new BancoPalabrasRosco.Entrada("A", "ARCADE", "Coin-operated video game machine typical of 1980s and 1990s arcades."),
                new BancoPalabrasRosco.Entrada("B", "BIT", "Smallest unit of computer information, which can take the value zero or one."),
                new BancoPalabrasRosco.Entrada("C", "CARTRIDGE", "Removable casing containing the game data for many classic consoles."),
                new BancoPalabrasRosco.Entrada("D", "DONKEY", "Name of the gorilla protagonist of the 1981 Nintendo video game later known as Donkey Kong."),
                new BancoPalabrasRosco.Entrada("E", "EMULATOR", "Software that imitates the operation of a console or other device on a computer."),
                new BancoPalabrasRosco.Entrada("F", "FRAMERATE", "Rate indicating how many frames a display renders per second."),
                new BancoPalabrasRosco.Entrada("G", "GAMER", "Person who enjoys playing video games, also called a player."),
                new BancoPalabrasRosco.Entrada("H", "HITBOX", "Invisible area that determines when a collision occurs between objects in a video game."),
                new BancoPalabrasRosco.Entrada("I", "INVADER", "Alien enemy from the classic Taito space shooter released in 1978."),
                new BancoPalabrasRosco.Entrada("J", "JOYSTICK", "Directional control lever used on arcade cabinets and video game systems."),
                new BancoPalabrasRosco.Entrada("L", "LAG", "Noticeable delay or latency that makes online gaming difficult."),
                new BancoPalabrasRosco.Entrada("M", "MULTIPLAYER", "Game mode in which several people participate at the same time."),
                new BancoPalabrasRosco.Entrada("N", "NINTENDO", "Japanese video game company originally founded in 1889."),
                new BancoPalabrasRosco.Entrada("O", "OVERCLOCK", "Technique that increases a processor clock speed beyond its factory settings."),
                new BancoPalabrasRosco.Entrada("P", "PIXEL", "Smallest elementary unit of color forming an image on a digital screen."),
                new BancoPalabrasRosco.Entrada("Q", "QUBIT", "Quantum bit, the basic unit of information in quantum computing."),
                new BancoPalabrasRosco.Entrada("R", "RETRO", "Style evoking the video games and hardware of past decades."),
                new BancoPalabrasRosco.Entrada("S", "SPRITE", "Two-dimensional image representing a character or object in a video game."),
                new BancoPalabrasRosco.Entrada("T", "TETRIS", "Falling geometric puzzle video game created by Alexey Pajitnov."),
                new BancoPalabrasRosco.Entrada("U", "PAUSE", "Temporary interruption of a match to freeze the action."),
                new BancoPalabrasRosco.Entrada("V", "VECTOR", "Type of graphics drawn using lines and geometric shapes, such as those in Asteroids."),
                new BancoPalabrasRosco.Entrada("X", "PIXELART", "Visual style of classic video games, crafted with visible pixels on a grid."),
                new BancoPalabrasRosco.Entrada("Y", "BYTE", "Unit of digital information typically made up of eight bits."),
                new BancoPalabrasRosco.Entrada("Z", "ZELDA", "Princess of the kingdom of Hyrule in The Legend of Zelda video game series."));

        assertEquals(esperadas, BancoPalabrasRosco.todas());
        assertEquals(24, BancoPalabrasRosco.todas().size());
        assertTrue(BancoPalabrasRosco.todas().stream()
                .allMatch(entrada -> !entrada.letra().isBlank()
                        && !entrada.palabra().isBlank()
                        && !entrada.definicion().isBlank()
                        && entrada.palabra().length() <= 255
                        && entrada.definicion().length() <= 1000));
    }

    @Test
    void modalidadReducidaEsAleatoriaDeDoceYConservaOrdenDelBanco() {
        List<BancoPalabrasRosco.Entrada> reducidas = BancoPalabrasRosco.obtener(
                com.dacs.backend.rosco.model.ModalidadRosco.REDUCIDO, new Random(23));

        assertEquals(12, reducidas.size());
        assertEquals(reducidas.stream().map(BancoPalabrasRosco.Entrada::letra).sorted((a, b) ->
                Integer.compare(indiceDe(a), indiceDe(b))).toList(),
                reducidas.stream().map(BancoPalabrasRosco.Entrada::letra).toList());
        assertEquals(12, reducidas.stream().map(BancoPalabrasRosco.Entrada::letra).distinct().count());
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
