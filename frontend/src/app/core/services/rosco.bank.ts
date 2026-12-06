import { LETRAS_ROSCO, LetraRosco, PartidaRosco, PrefijoLetra } from '../models/rosco.model';

export interface EntradaBancoRosco {
  readonly definicion: string;
  readonly palabra: string;
  readonly prefijo: PrefijoLetra;
}

export const BANCO_PALABRAS_ROSCO: Readonly<Record<string, EntradaBancoRosco>> = {
  A: { definicion: 'Máquina recreativa de videojuegos accionada por monedas, típica de los salones de los años 80 y 90.', palabra: 'ARCADE', prefijo: 'EMPIEZA_CON' },
  B: { definicion: 'Unidad mínima de información informática que puede tomar el valor de cero o uno.', palabra: 'BIT', prefijo: 'EMPIEZA_CON' },
  C: { definicion: 'Cartucho extraíble que contenía los juegos de muchas consolas clásicas.', palabra: 'CARTUCHO', prefijo: 'EMPIEZA_CON' },
  D: { definicion: 'Nombre del gorila protagonista del videojuego de Nintendo de 1981 que luego sería conocido como Donkey Kong.', palabra: 'DONKEY', prefijo: 'EMPIEZA_CON' },
  E: { definicion: 'Programa que imita el funcionamiento de una consola u otro dispositivo en una computadora.', palabra: 'EMULADOR', prefijo: 'EMPIEZA_CON' },
  F: { definicion: 'Tasa que indica cuántos fotogramas muestra una pantalla por segundo.', palabra: 'FRAMERATE', prefijo: 'EMPIEZA_CON' },
  G: { definicion: 'Persona aficionada a los videojuegos, también llamada jugador o jugadora.', palabra: 'GAMER', prefijo: 'EMPIEZA_CON' },
  H: { definicion: 'Área invisible que determina cuándo ocurre una colisión entre objetos de un videojuego.', palabra: 'HITBOX', prefijo: 'EMPIEZA_CON' },
  I: { definicion: 'Invasor extraterrestre del clásico juego de disparos espaciales de Taito lanzado en 1978.', palabra: 'INVADER', prefijo: 'EMPIEZA_CON' },
  J: { definicion: 'Palanca de mando direccional utilizada en máquinas arcade y videojuegos.', palabra: 'JOYSTICK', prefijo: 'EMPIEZA_CON' },
  L: { definicion: 'Retraso o latencia que dificulta jugar en línea.', palabra: 'LAG', prefijo: 'EMPIEZA_CON' },
  M: { definicion: 'Modalidad de juego en la que participan varias personas al mismo tiempo.', palabra: 'MULTIPLAYER', prefijo: 'EMPIEZA_CON' },
  N: { definicion: 'Empresa japonesa de videojuegos fundada originalmente en 1889.', palabra: 'NINTENDO', prefijo: 'EMPIEZA_CON' },
  'Ñ': { definicion: 'Disciplina que concibe las mecánicas, la estética y la ambientación de un videojuego.', palabra: 'DISEÑO', prefijo: 'CONTIENE' },
  O: { definicion: 'Técnica que aumenta la frecuencia de funcionamiento de un procesador por encima de sus valores de fábrica.', palabra: 'OVERCLOCK', prefijo: 'EMPIEZA_CON' },
  P: { definicion: 'Unidad elemental de color que forma una imagen en una pantalla digital.', palabra: 'PIXEL', prefijo: 'EMPIEZA_CON' },
  Q: { definicion: 'Bit cuántico, unidad básica de información de la computación cuántica.', palabra: 'QUBIT', prefijo: 'EMPIEZA_CON' },
  R: { definicion: 'Estilo que evoca los videojuegos y el hardware de décadas pasadas.', palabra: 'RETRO', prefijo: 'EMPIEZA_CON' },
  S: { definicion: 'Imagen bidimensional que representa un personaje u objeto en un videojuego.', palabra: 'SPRITE', prefijo: 'EMPIEZA_CON' },
  T: { definicion: 'Videojuego de piezas geométricas descendentes creado por Alekséi Pázhitnov.', palabra: 'TETRIS', prefijo: 'EMPIEZA_CON' },
  U: { definicion: 'Interrupción temporal de una partida para detener la acción.', palabra: 'PAUSA', prefijo: 'CONTIENE' },
  V: { definicion: 'Tipo de imagen creada con líneas y formas geométricas, como los gráficos del juego Asteroids.', palabra: 'VECTORIAL', prefijo: 'EMPIEZA_CON' },
  X: { definicion: 'Estilo gráfico de los videojuegos antiguos, creado con píxeles visibles en una cuadrícula.', palabra: 'PIXELART', prefijo: 'CONTIENE' },
  Y: { definicion: 'Unidad de información formada habitualmente por ocho bits.', palabra: 'BYTE', prefijo: 'CONTIENE' },
  Z: { definicion: 'Princesa del reino de Hyrule en la saga de videojuegos The Legend of Zelda.', palabra: 'ZELDA', prefijo: 'EMPIEZA_CON' },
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
