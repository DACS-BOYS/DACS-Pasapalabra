import { LETRAS_ROSCO, LetraRosco, PartidaRosco, PrefijoLetra } from '../models/rosco.model';

export interface EntradaBancoRosco {
  readonly definicion: string;
  readonly palabra: string;
  readonly prefijo: PrefijoLetra;
}

export const BANCO_PALABRAS_ROSCO: Readonly<Record<string, EntradaBancoRosco>> = {
  A: { definicion: 'Coin-operated video game machine typical of 1980s and 1990s arcades.', palabra: 'ARCADE', prefijo: 'EMPIEZA_CON' },
  B: { definicion: 'Smallest unit of computer information, which can take the value zero or one.', palabra: 'BIT', prefijo: 'EMPIEZA_CON' },
  C: { definicion: 'Removable casing containing the game data for many classic consoles.', palabra: 'CARTRIDGE', prefijo: 'EMPIEZA_CON' },
  D: { definicion: 'Name of the gorilla protagonist of the 1981 Nintendo video game later known as Donkey Kong.', palabra: 'DONKEY', prefijo: 'EMPIEZA_CON' },
  E: { definicion: 'Software that imitates the operation of a console or other device on a computer.', palabra: 'EMULATOR', prefijo: 'EMPIEZA_CON' },
  F: { definicion: 'Rate indicating how many frames a display renders per second.', palabra: 'FRAMERATE', prefijo: 'EMPIEZA_CON' },
  G: { definicion: 'Person who enjoys playing video games, also called a player.', palabra: 'GAMER', prefijo: 'EMPIEZA_CON' },
  H: { definicion: 'Invisible area that determines when a collision occurs between objects in a video game.', palabra: 'HITBOX', prefijo: 'EMPIEZA_CON' },
  I: { definicion: 'Alien enemy from the classic Taito space shooter released in 1978.', palabra: 'INVADER', prefijo: 'EMPIEZA_CON' },
  J: { definicion: 'Directional control lever used on arcade cabinets and video game systems.', palabra: 'JOYSTICK', prefijo: 'EMPIEZA_CON' },
  L: { definicion: 'Noticeable delay or latency that makes online gaming difficult.', palabra: 'LAG', prefijo: 'EMPIEZA_CON' },
  M: { definicion: 'Game mode in which several people participate at the same time.', palabra: 'MULTIPLAYER', prefijo: 'EMPIEZA_CON' },
  N: { definicion: 'Japanese video game company originally founded in 1889.', palabra: 'NINTENDO', prefijo: 'EMPIEZA_CON' },
  O: { definicion: 'Technique that increases a processor clock speed beyond its factory settings.', palabra: 'OVERCLOCK', prefijo: 'EMPIEZA_CON' },
  P: { definicion: 'Smallest elementary unit of color forming an image on a digital screen.', palabra: 'PIXEL', prefijo: 'EMPIEZA_CON' },
  Q: { definicion: 'Quantum bit, the basic unit of information in quantum computing.', palabra: 'QUBIT', prefijo: 'EMPIEZA_CON' },
  R: { definicion: 'Style evoking the video games and hardware of past decades.', palabra: 'RETRO', prefijo: 'EMPIEZA_CON' },
  S: { definicion: 'Two-dimensional image representing a character or object in a video game.', palabra: 'SPRITE', prefijo: 'EMPIEZA_CON' },
  T: { definicion: 'Falling geometric puzzle video game created by Alexey Pajitnov.', palabra: 'TETRIS', prefijo: 'EMPIEZA_CON' },
  U: { definicion: 'Temporary interruption of a match to freeze the action.', palabra: 'PAUSE', prefijo: 'CONTIENE' },
  V: { definicion: 'Type of graphics drawn using lines and geometric shapes, such as those in Asteroids.', palabra: 'VECTOR', prefijo: 'EMPIEZA_CON' },
  X: { definicion: 'Visual style of classic video games, crafted with visible pixels on a grid.', palabra: 'PIXELART', prefijo: 'CONTIENE' },
  Y: { definicion: 'Unit of digital information typically made up of eight bits.', palabra: 'BYTE', prefijo: 'CONTIENE' },
  Z: { definicion: 'Princess of the kingdom of Hyrule in The Legend of Zelda video game series.', palabra: 'ZELDA', prefijo: 'EMPIEZA_CON' },
};

export function crearPartidaRoscoLocal(
  tiempoRestante: number,
  letrasSeleccionadas: readonly string[] = LETRAS_ROSCO,
  idPartida = `rosco-local-${Date.now()}`,
  bancoExterno: Readonly<Record<string, EntradaBancoRosco>> = {},
): { partida: PartidaRosco; respuestas: ReadonlyMap<string, string> } {
  const respuestas = new Map<string, string>();
  const letras: LetraRosco[] = letrasSeleccionadas.map((letra, index) => {
    const entrada = bancoExterno[letra] ?? BANCO_PALABRAS_ROSCO[letra];
    if (!entrada) throw new Error(`No hay una entrada de palabras para ${letra}.`);

    respuestas.set(letra, entrada.palabra);
    return {
      letra,
      estado: index === 0 ? 'ACTUAL' : 'PENDIENTE',
      definicion: entrada.definicion,
      longitud: [...entrada.palabra].length,
      prefijo: entrada.prefijo,
      letrasPista: Array.from({ length: [...entrada.palabra].length }, () => null),
      pistaUsada: false,
      puntosPotenciales: 100,
    };
  });

  return {
    partida: {
      idPartida,
      puntaje: 0,
      tiempoRestante,
      letras,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO',
    },
    respuestas,
  };
}
