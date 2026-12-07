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
            new Entrada("A", "ARCADE", "Coin-operated video game machine typical of 1980s and 1990s arcades."),
            new Entrada("B", "BIT", "Smallest unit of computer information, which can take the value zero or one."),
            new Entrada("C", "CARTRIDGE", "Removable casing containing the game data for many classic consoles."),
            new Entrada("D", "DONKEY", "Name of the gorilla protagonist of the 1981 Nintendo video game later known as Donkey Kong."),
            new Entrada("E", "EMULATOR", "Software that imitates the operation of a console or other device on a computer."),
            new Entrada("F", "FRAMERATE", "Rate indicating how many frames a display renders per second."),
            new Entrada("G", "GAMER", "Person who enjoys playing video games, also called a player."),
            new Entrada("H", "HITBOX", "Invisible area that determines when a collision occurs between objects in a video game."),
            new Entrada("I", "INVADER", "Alien enemy from the classic Taito space shooter released in 1978."),
            new Entrada("J", "JOYSTICK", "Directional control lever used on arcade cabinets and video game systems."),
            new Entrada("L", "LAG", "Noticeable delay or latency that makes online gaming difficult."),
            new Entrada("M", "MULTIPLAYER", "Game mode in which several people participate at the same time."),
            new Entrada("N", "NINTENDO", "Japanese video game company originally founded in 1889."),
            new Entrada("O", "OVERCLOCK", "Technique that increases a processor clock speed beyond its factory settings."),
            new Entrada("P", "PIXEL", "Smallest elementary unit of color forming an image on a digital screen."),
            new Entrada("Q", "QUBIT", "Quantum bit, the basic unit of information in quantum computing."),
            new Entrada("R", "RETRO", "Style evoking the video games and hardware of past decades."),
            new Entrada("S", "SPRITE", "Two-dimensional image representing a character or object in a video game."),
            new Entrada("T", "TETRIS", "Falling geometric puzzle video game created by Alexey Pajitnov."),
            new Entrada("U", "PAUSE", "Temporary interruption of a match to freeze the action."),
            new Entrada("V", "VECTOR", "Type of graphics drawn using lines and geometric shapes, such as those in Asteroids."),
            new Entrada("X", "PIXELART", "Visual style of classic video games, crafted with visible pixels on a grid."),
            new Entrada("Y", "BYTE", "Unit of digital information typically made up of eight bits."),
            new Entrada("Z", "ZELDA", "Princess of the kingdom of Hyrule in The Legend of Zelda video game series."));

    private BancoPalabrasRosco() {
    }

    public static List<Entrada> obtener(ModalidadRosco modalidad, Random random) {
        if (modalidad != ModalidadRosco.REDUCIDO) {
            return PALABRAS;
        }

        List<Entrada> mezcladas = new ArrayList<>(PALABRAS);
        Collections.shuffle(mezcladas, random);
        Set<String> letrasSeleccionadas = mezcladas.subList(0, 12).stream()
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
