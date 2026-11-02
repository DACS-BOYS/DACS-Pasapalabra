import { Injectable, OnDestroy, computed, signal } from '@angular/core';
import {
  EstadoPartida,
  LetraRosco,
  PartidaRosco,
  LETRAS_ROSCO,
} from '../models/rosco.model';

interface BancoPregunta {
  letra: string;
  prefijo: 'EMPIEZA_CON' | 'CONTIENE';
  definicion: string;
  longitud: number;
  palabra: string;
}

const BANCO_DEFINICIONES_ARCADE: readonly BancoPregunta[] = [
  {
    letra: 'A',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Máquina recreativa de videojuegos accionada por monedas típica de los salones de los años 80 y 90.',
    longitud: 6,
    palabra: 'ARCADE',
  },
  {
    letra: 'B',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Unidad mínima de información en informática que puede tomar el valor de cero o uno.',
    longitud: 3,
    palabra: 'BIT',
  },
  {
    letra: 'C',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Soporte de almacenamiento extraíble en carcasa de plástico que contenía los juegos en consolas retro.',
    longitud: 8,
    palabra: 'CARTUCHO',
  },
  {
    letra: 'D',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Primer nombre del emblemático gorila de Nintendo creado por Shigeru Miyamoto en 1981.',
    longitud: 6,
    palabra: 'DONKEY',
  },
  {
    letra: 'E',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Software informático que reproduce la funcionalidad de un hardware de consola en una PC moderna.',
    longitud: 8,
    palabra: 'EMULADOR',
  },
  {
    letra: 'F',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Frecuencia con la que una pantalla muestra fotogramas consecutivos de animación por segundo.',
    longitud: 9,
    palabra: 'FRAMERATE',
  },
  {
    letra: 'G',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Persona apasionada por jugar videojuegos de manera aficionada o profesional en torneos de eSports.',
    longitud: 5,
    palabra: 'GAMER',
  },
  {
    letra: 'H',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Área geométrica invisible que determina cuándo ocurre una colisión o impacto dentro del juego.',
    longitud: 6,
    palabra: 'HITBOX',
  },
  {
    letra: 'I',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Nave alienígena atacante del mítico título de disparos espaciales desarrollado por Taito en 1978.',
    longitud: 7,
    palabra: 'INVADER',
  },
  {
    letra: 'J',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Palanca de mando direccional con microswitches utilizada en los paneles de control de máquinas arcade.',
    longitud: 8,
    palabra: 'JOYSTICK',
  },
  {
    letra: 'L',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Retardo o latencia no deseada en la comunicación de red entre el cliente y el servidor de juego.',
    longitud: 3,
    palabra: 'LAG',
  },
  {
    letra: 'M',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Modalidad interactiva que permite la participación cooperativa o competitiva de varios jugadores a la vez.',
    longitud: 11,
    palabra: 'MULTIPLAYER',
  },
  {
    letra: 'N',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Legendaria empresa japonesa de videojuegos fundada originalmente en 1889 como fabricante de naipes Hanafuda.',
    longitud: 8,
    palabra: 'NINTENDO',
  },
  {
    letra: 'Ñ',
    prefijo: 'CONTIENE',
    definicion: 'Disciplina creativa que concibe las mecánicas, estética visual y ambientación general de una obra interactiva.',
    longitud: 6,
    palabra: 'DISEÑO',
  },
  {
    letra: 'O',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Práctica para forzar a un procesador o tarjeta gráfica a operar por encima de sus frecuencias de fábrica.',
    longitud: 9,
    palabra: 'OVERCLOCK',
  },
  {
    letra: 'P',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Unidad elemental más pequeña de color en una pantalla digital que compone toda la imagen visual.',
    longitud: 5,
    palabra: 'PIXEL',
  },
  {
    letra: 'Q',
    prefijo: 'CONTIENE',
    definicion: 'Elemento cúbico fundamental utilizado para la minería y construcción en el universo de Minecraft.',
    longitud: 6,
    palabra: 'BLOQUE',
  },
  {
    letra: 'R',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Estilo estético nostálgico que rememora los videojuegos, música y hardware de los años 80 y 90.',
    longitud: 5,
    palabra: 'RETRO',
  },
  {
    letra: 'S',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Elemento gráfico bidimensional animado que se renderiza e interactúa sobre el fondo en juegos 2D.',
    longitud: 6,
    palabra: 'SPRITE',
  },
  {
    letra: 'T',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Mítico rompecabezas de tetrominós descendentes ideado por Alekséi Pázhitnov en la Unión Soviética en 1984.',
    longitud: 6,
    palabra: 'TETRIS',
  },
  {
    letra: 'U',
    prefijo: 'CONTIENE',
    definicion: 'Detención temporal del flujo de la partida que permite al usuario pausar la acción o abrir la configuración.',
    longitud: 5,
    palabra: 'PAUSA',
  },
  {
    letra: 'V',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Tipo de gráficos basados en líneas luminosas y rayos catódicos vistos en títulos clásicos como Asteroids.',
    longitud: 9,
    palabra: 'VECTORIAL',
  },
  {
    letra: 'X',
    prefijo: 'CONTIENE',
    definicion: 'Forma de arte digital donde los gráficos se crean detallando minuciosamente cada punto en una matriz pixelada.',
    longitud: 8,
    palabra: 'PIXELART',
  },
  {
    letra: 'Y',
    prefijo: 'CONTIENE',
    definicion: 'Unidad de almacenamiento informático compuesta habitualmente por una secuencia ordenada de ocho bits contiguos.',
    longitud: 4,
    palabra: 'BYTE',
  },
  {
    letra: 'Z',
    prefijo: 'EMPIEZA_CON',
    definicion: 'Princesa titular del legendario reino de Hyrule en la célebre franquicia de aventuras fantásticas de Nintendo.',
    longitud: 5,
    palabra: 'ZELDA',
  },
];

@Injectable({
  providedIn: 'root',
})
export class RoscoService implements OnDestroy {
  private timerId: ReturnType<typeof setInterval> | null = null;

  public readonly partida = signal<PartidaRosco | null>(null);
  public readonly tiempoRestante = signal<number>(120);

  public readonly letraActual = computed<LetraRosco | null>(() => {
    const p = this.partida();
    if (!p || p.indiceActual < 0 || p.indiceActual >= p.letras.length) {
      return null;
    }
    return p.letras[p.indiceActual];
  });

  public readonly casillasActuales = computed<string[]>(() => {
    const actual = this.letraActual();
    if (!actual || actual.longitud <= 0) {
      return [];
    }
    const pistas = actual.letrasPista;
    return Array.from({ length: actual.longitud }, (_, i) => {
      if (pistas && pistas[i]) {
        return pistas[i]!;
      }
      return '_';
    });
  });

  public iniciarPartida(tiempoInicial: number = 120): void {
    this.detenerTemporizador();
    this.tiempoRestante.set(tiempoInicial);

    const letras: LetraRosco[] = LETRAS_ROSCO.map((letra, index) => {
      const bancoItem = BANCO_DEFINICIONES_ARCADE.find((b) => b.letra === letra) || {
        letra,
        prefijo: 'EMPIEZA_CON' as const,
        definicion: `Definición para la letra ${letra}`,
        longitud: 5,
        palabra: letra.repeat(5),
      };

      return {
        letra,
        estado: index === 0 ? 'ACTUAL' : 'PENDIENTE',
        definicion: bancoItem.definicion,
        longitud: bancoItem.longitud,
        prefijo: bancoItem.prefijo,
        palabra: bancoItem.palabra,
        letrasPista: new Array(bancoItem.longitud).fill(null),
        pistaUsada: false,
        puntosPotenciales: 100,
      };
    });

    const idPartida = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `partida-rosco-${Date.now()}`;

    const nuevaPartida: PartidaRosco = {
      idPartida,
      puntaje: 0,
      tiempoRestante: tiempoInicial,
      letras,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO',
    };

    this.partida.set(nuevaPartida);
    this.iniciarTemporizador();
  }

  public detenerTemporizador(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public pasarPalabra(): void {
    const current = this.partida();
    if (!current || current.estadoPartida !== 'EN_PROGRESO') {
      return;
    }

    const indiceActual = current.indiceActual;
    const letrasActualizadas = [...current.letras];

    // La letra actual pasa a 'PASADA'
    letrasActualizadas[indiceActual] = {
      ...letrasActualizadas[indiceActual],
      estado: 'PASADA',
    };

    const siguienteIndice = this.buscarSiguienteIndice(letrasActualizadas, indiceActual);

    if (siguienteIndice === -1) {
      // No quedan letras pendientes ni pasadas, la partida se completa
      this.detenerTemporizador();
      this.partida.set({
        ...current,
        letras: letrasActualizadas,
        estadoPartida: 'COMPLETADA',
      });
      return;
    }

    letrasActualizadas[siguienteIndice] = {
      ...letrasActualizadas[siguienteIndice],
      estado: 'ACTUAL',
    };

    this.partida.set({
      ...current,
      letras: letrasActualizadas,
      indiceActual: siguienteIndice,
    });
  }

  public enviarRespuesta(respuesta: string): void {
    const current = this.partida();
    if (!current || current.estadoPartida !== 'EN_PROGRESO') {
      return;
    }

    const indiceActual = current.indiceActual;
    const actual = current.letras[indiceActual];
    if (!actual) {
      return;
    }

    const solNormalizada = this.normalizarTexto(actual.palabra || '');
    const resNormalizada = this.normalizarTexto(respuesta);
    const esCorrecta = solNormalizada === resNormalizada && resNormalizada.length > 0;

    const puntosOtorgados = esCorrecta ? (actual.puntosPotenciales ?? 100) : 0;
    const nuevoPuntaje = current.puntaje + puntosOtorgados;

    const letrasActualizadas = [...current.letras];
    letrasActualizadas[indiceActual] = {
      ...actual,
      estado: esCorrecta ? 'ACERTADA' : 'ERRADA',
    };

    const siguienteIndice = this.buscarSiguienteIndice(letrasActualizadas, indiceActual);

    if (siguienteIndice === -1) {
      this.detenerTemporizador();
      this.partida.set({
        ...current,
        puntaje: nuevoPuntaje,
        letras: letrasActualizadas,
        estadoPartida: 'COMPLETADA',
      });
      return;
    }

    letrasActualizadas[siguienteIndice] = {
      ...letrasActualizadas[siguienteIndice],
      estado: 'ACTUAL',
    };

    this.partida.set({
      ...current,
      puntaje: nuevoPuntaje,
      letras: letrasActualizadas,
      indiceActual: siguienteIndice,
    });
  }

  public pedirPista(): void {
    const current = this.partida();
    if (!current || current.estadoPartida !== 'EN_PROGRESO') {
      return;
    }

    const indiceActual = current.indiceActual;
    const actual = current.letras[indiceActual];
    if (!actual || actual.pistaUsada) {
      return;
    }

    const letrasPista = actual.letrasPista ? [...actual.letrasPista] : new Array(actual.longitud).fill(null);
    const indicesDisponibles: number[] = [];
    for (let i = 0; i < actual.longitud; i++) {
      if (!letrasPista[i]) {
        indicesDisponibles.push(i);
      }
    }

    if (indicesDisponibles.length === 0) {
      return;
    }

    const idx = indicesDisponibles[0];
    const palabra = actual.palabra || '';
    const charRevelado = palabra[idx] ? palabra[idx].toUpperCase() : actual.letra;
    letrasPista[idx] = charRevelado;

    const letrasActualizadas = [...current.letras];
    letrasActualizadas[indiceActual] = {
      ...actual,
      letrasPista,
      pistaUsada: true,
      puntosPotenciales: 50,
    };

    this.partida.set({
      ...current,
      letras: letrasActualizadas,
    });
  }

  public responder(acierto: boolean): void {
    const current = this.partida();
    if (!current || current.estadoPartida !== 'EN_PROGRESO') {
      return;
    }

    const indiceActual = current.indiceActual;
    const actual = current.letras[indiceActual];
    if (!actual) {
      return;
    }

    const puntosOtorgados = acierto ? (actual.puntosPotenciales ?? 100) : 0;
    const nuevoPuntaje = current.puntaje + puntosOtorgados;

    const letrasActualizadas = [...current.letras];
    letrasActualizadas[indiceActual] = {
      ...actual,
      estado: acierto ? 'ACERTADA' : 'ERRADA',
    };

    const siguienteIndice = this.buscarSiguienteIndice(letrasActualizadas, indiceActual);

    if (siguienteIndice === -1) {
      this.detenerTemporizador();
      this.partida.set({
        ...current,
        puntaje: nuevoPuntaje,
        letras: letrasActualizadas,
        estadoPartida: 'COMPLETADA',
      });
      return;
    }

    letrasActualizadas[siguienteIndice] = {
      ...letrasActualizadas[siguienteIndice],
      estado: 'ACTUAL',
    };

    this.partida.set({
      ...current,
      puntaje: nuevoPuntaje,
      letras: letrasActualizadas,
      indiceActual: siguienteIndice,
    });
  }

  public reiniciarPartida(): void {
    this.iniciarPartida();
  }

  public ngOnDestroy(): void {
    this.detenerTemporizador();
  }

  private normalizarTexto(texto: string): string {
    return (texto || '')
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  private iniciarTemporizador(): void {
    this.timerId = setInterval(() => {
      const tiempo = this.tiempoRestante();
      if (tiempo <= 1) {
        this.detenerTemporizador();
        this.tiempoRestante.set(0);

        const current = this.partida();
        if (current && current.estadoPartida === 'EN_PROGRESO') {
          this.partida.set({
            ...current,
            tiempoRestante: 0,
            estadoPartida: 'TIEMPO_AGOTADO',
          });
        }
      } else {
        const nuevoTiempo = tiempo - 1;
        this.tiempoRestante.set(nuevoTiempo);

        const current = this.partida();
        if (current && current.estadoPartida === 'EN_PROGRESO') {
          this.partida.set({
            ...current,
            tiempoRestante: nuevoTiempo,
          });
        }
      }
    }, 1000);
  }

  private buscarSiguienteIndice(letras: LetraRosco[], desdeIndice: number): number {
    const total = letras.length;
    for (let i = 1; i <= total; i++) {
      const idx = (desdeIndice + i) % total;
      const estado = letras[idx].estado;
      if (estado === 'PENDIENTE' || estado === 'PASADA') {
        return idx;
      }
    }
    return -1;
  }
}
