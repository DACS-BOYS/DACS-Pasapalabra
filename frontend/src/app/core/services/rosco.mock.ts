import { LetraRosco, LETRAS_ROSCO, PartidaRosco } from '../models/rosco.model';

const BANCO_DEFINICIONES: Record<string, { definicion: string; palabra: string; prefijo?: 'EMPIEZA_CON' | 'CONTIENE' }> = {
  A: { definicion: 'Máquina recreativa de videojuegos accionada por monedas típica de los salones de los años 80 y 90.', palabra: 'ARCADE' },
  B: { definicion: 'Unidad mínima de información en informática que puede tomar el valor de cero o uno.', palabra: 'BIT' },
  C: { definicion: 'Soporte de almacenamiento extraíble en carcasa de plástico que contenía los juegos en consolas retro.', palabra: 'CARTUCHO' },
  D: { definicion: 'Primer nombre del emblemático gorila de Nintendo creado por Shigeru Miyamoto en 1981.', palabra: 'DONKEY' },
  E: { definicion: 'Software informático que reproduce la funcionalidad de un hardware de consola en una PC moderna.', palabra: 'EMULADOR' },
  F: { definicion: 'Frecuencia con la que una pantalla muestra fotogramas consecutivos de animación por segundo.', palabra: 'FRAMERATE' },
  G: { definicion: 'Persona apasionada por jugar videojuegos de manera aficionada o profesional en torneos de eSports.', palabra: 'GAMER' },
  H: { definicion: 'Área geométrica invisible que determina cuándo ocurre una colisión o impacto dentro del juego.', palabra: 'HITBOX' },
  I: { definicion: 'Nave alienígena atacante del mítico título de disparos espaciales desarrollado por Taito en 1978.', palabra: 'INVADER' },
  J: { definicion: 'Palanca de mando direccional utilizada en los paneles de control de máquinas arcade.', palabra: 'JOYSTICK' },
  L: { definicion: 'Retardo o latencia no deseada en la comunicación de red entre el cliente y el servidor de juego.', palabra: 'LAG' },
  M: { definicion: 'Modalidad interactiva que permite la participación cooperativa o competitiva de varios jugadores.', palabra: 'MULTIPLAYER' },
  N: { definicion: 'Legendaria empresa japonesa de videojuegos fundada originalmente en 1889.', palabra: 'NINTENDO' },
  'Ñ': { definicion: 'Disciplina creativa que concibe las mecánicas, estética visual y ambientación de una obra interactiva.', palabra: 'DISEÑO', prefijo: 'CONTIENE' },
  O: { definicion: 'Práctica para forzar a un procesador o tarjeta gráfica a operar por encima de sus frecuencias de fábrica.', palabra: 'OVERCLOCK' },
  P: { definicion: 'Unidad elemental más pequeña de color en una pantalla digital.', palabra: 'PIXEL' },
  Q: { definicion: 'Elemento cúbico fundamental utilizado para la minería y construcción en Minecraft.', palabra: 'BLOQUE', prefijo: 'CONTIENE' },
  R: { definicion: 'Estilo estético nostálgico que rememora los videojuegos, música y hardware de los años 80 y 90.', palabra: 'RETRO' },
  S: { definicion: 'Elemento gráfico bidimensional animado que se renderiza sobre el fondo en juegos 2D.', palabra: 'SPRITE' },
  T: { definicion: 'Mítico rompecabezas de tetrominós descendentes ideado por Alekséi Pázhitnov.', palabra: 'TETRIS' },
  U: { definicion: 'Detención temporal del flujo de la partida que permite pausar la acción.', palabra: 'PAUSA', prefijo: 'CONTIENE' },
  V: { definicion: 'Tipo de gráficos basados en líneas luminosas vistos en títulos clásicos como Asteroids.', palabra: 'VECTORIAL' },
  X: { definicion: 'Forma de arte digital donde los gráficos se crean detallando cada punto en una matriz pixelada.', palabra: 'PIXELART', prefijo: 'CONTIENE' },
  Y: { definicion: 'Unidad de almacenamiento informático compuesta habitualmente por ocho bits contiguos.', palabra: 'BYTE', prefijo: 'CONTIENE' },
  Z: { definicion: 'Princesa titular del legendario reino de Hyrule en la célebre franquicia de Nintendo.', palabra: 'ZELDA' },
};

export function crearPartidaRoscoMock(tiempoRestante: number): { partida: PartidaRosco; respuestas: Map<string, string> } {
  const respuestas = new Map<string, string>();
  const letras: LetraRosco[] = LETRAS_ROSCO.map((letra, index) => {
    const item = BANCO_DEFINICIONES[letra] ?? {
      definicion: `Definición para la letra ${letra}`,
      palabra: letra.repeat(5),
    };
    respuestas.set(letra, item.palabra);
    return {
      letra,
      estado: index === 0 ? 'ACTUAL' : 'PENDIENTE',
      definicion: item.definicion,
      longitud: [...item.palabra].length,
      prefijo: item.prefijo ?? 'EMPIEZA_CON',
      letrasPista: Array.from({ length: [...item.palabra].length }, () => null),
      pistaUsada: false,
      puntosPotenciales: 100,
    };
  });
  return {
    partida: {
      idPartida: `partida-rosco-${Date.now()}`,
      puntaje: 0,
      tiempoRestante,
      letras,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO',
    },
    respuestas,
  };
}
