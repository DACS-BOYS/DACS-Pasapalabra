import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  CategoriaTrivia,
  DificultadTrivia,
  PartidaTrivia,
  PreguntaTrivia,
  ResultadoTriviaResponse,
} from '../models/trivia.model';
import { GameBankService } from './game-bank.service';

export interface BancoItemTrivia {
  idPregunta: string;
  categoria: CategoriaTrivia;
  dificultad: DificultadTrivia;
  enunciado: string;
  opcionCorrecta: string;
  distractores: [string, string, string];
}

export const BANCO_PREGUNTAS_TRIVIA: readonly BancoItemTrivia[] = [
  {
    idPregunta: 'TRV-01',
    categoria: 'CIENCIA',
    dificultad: 'FACIL',
    enunciado: '¿Qué partícula subatómica posee carga eléctrica negativa?',
    opcionCorrecta: 'Electrón',
    distractores: ['Protón', 'Neutrón', 'Positrón'],
  },
  {
    idPregunta: 'TRV-02',
    categoria: 'CIENCIA',
    dificultad: 'MEDIA',
    enunciado: '¿Cuál es el gas más abundante en la atmósfera del planeta Tierra?',
    opcionCorrecta: 'Nitrógeno',
    distractores: ['Oxígeno', 'Dióxido de carbono', 'Hidrógeno'],
  },
  {
    idPregunta: 'TRV-03',
    categoria: 'CIENCIA',
    dificultad: 'DIFICIL',
    enunciado: '¿A qué velocidad aproximada viaja la luz en el vacío?',
    opcionCorrecta: '300.000 km/s',
    distractores: ['150.000 km/s', '30.000 km/s', '3.000.000 km/s'],
  },
  {
    idPregunta: 'TRV-04',
    categoria: 'HISTORIA',
    dificultad: 'FACIL',
    enunciado: '¿En qué año se lanzó el legendario juego arcade Pac-Man de Namco?',
    opcionCorrecta: '1980',
    distractores: ['1978', '1982', '1985'],
  },
  {
    idPregunta: 'TRV-05',
    categoria: 'HISTORIA',
    dificultad: 'MEDIA',
    enunciado: '¿Qué civilización precolombina erigió el santuario de Machu Picchu?',
    opcionCorrecta: 'Inca',
    distractores: ['Maya', 'Azteca', 'Olmeca'],
  },
  {
    idPregunta: 'TRV-06',
    categoria: 'HISTORIA',
    dificultad: 'DIFICIL',
    enunciado: '¿En qué año se produjo la emblemática caída del Muro de Berlín?',
    opcionCorrecta: '1989',
    distractores: ['1985', '1991', '1979'],
  },
  {
    idPregunta: 'TRV-07',
    categoria: 'ENTRETENIMIENTO',
    dificultad: 'FACIL',
    enunciado: '¿Cómo se llama el icónico fontanero de traje rojo creado por Shigeru Miyamoto?',
    opcionCorrecta: 'Mario',
    distractores: ['Luigi', 'Wario', 'Toad'],
  },
  {
    idPregunta: 'TRV-08',
    categoria: 'ENTRETENIMIENTO',
    dificultad: 'MEDIA',
    enunciado: '¿Qué consola doméstica de sobremesa popularizó el stick analógico en 1996?',
    opcionCorrecta: 'Nintendo 64',
    distractores: ['PlayStation', 'Sega Saturn', 'Dreamcast'],
  },
  {
    idPregunta: 'TRV-09',
    categoria: 'ENTRETENIMIENTO',
    dificultad: 'DIFICIL',
    enunciado: '¿Cuál fue el primer videojuego arcade comercialmente masivo lanzado por Atari en 1972?',
    opcionCorrecta: 'Pong',
    distractores: ['Space Invaders', 'Asteroids', 'Galaxian'],
  },
  {
    idPregunta: 'TRV-10',
    categoria: 'GEOGRAFIA',
    dificultad: 'FACIL',
    enunciado: '¿Cuál es el río más caudaloso y largo del planeta Tierra?',
    opcionCorrecta: 'Río Amazonas',
    distractores: ['Río Nilo', 'Río Misisipi', 'Río Yangtsé'],
  },
  {
    idPregunta: 'TRV-11',
    categoria: 'GEOGRAFIA',
    dificultad: 'MEDIA',
    enunciado: '¿Cuál es la capital oficial y sede de gobierno de Australia?',
    opcionCorrecta: 'Canberra',
    distractores: ['Sídney', 'Melbourne', 'Brisbane'],
  },
  {
    idPregunta: 'TRV-12',
    categoria: 'GEOGRAFIA',
    dificultad: 'DIFICIL',
    enunciado: '¿En qué país se localiza la cadena montañosa de los Montes Urales?',
    opcionCorrecta: 'Rusia',
    distractores: ['China', 'Kazajistán', 'Canadá'],
  },
  {
    idPregunta: 'TRV-13',
    categoria: 'CULTURA_GENERAL',
    dificultad: 'FACIL',
    enunciado: '¿Quién pintó la célebre obra maestra renacentista de La Gioconda?',
    opcionCorrecta: 'Leonardo da Vinci',
    distractores: ['Miguel Ángel', 'Rafael Sanzio', 'Sandro Botticelli'],
  },
  {
    idPregunta: 'TRV-14',
    categoria: 'CULTURA_GENERAL',
    dificultad: 'MEDIA',
    enunciado: '¿Qué elemento químico de la tabla periódica está simbolizado por las letras "Au"?',
    opcionCorrecta: 'Oro',
    distractores: ['Plata', 'Cobre', 'Aluminio'],
  },
  {
    idPregunta: 'TRV-15',
    categoria: 'CULTURA_GENERAL',
    dificultad: 'DIFICIL',
    enunciado: '¿Cuántos bytes componen exactamente un Kilobyte (KB) en formato binario estándar?',
    opcionCorrecta: '1024',
    distractores: ['1000', '512', '2048'],
  },
];

@Injectable({
  providedIn: 'root',
})
export class TriviaService implements OnDestroy {
  private readonly gameBankService = inject(GameBankService);
  private readonly http = inject(HttpClient, { optional: true });
  private resultadoRegistrado = false;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private preguntasRonda: PreguntaTrivia[] = [];
  private respuestasCorrectasMap = new Map<string, string>();
  private indiceActual = 0;

  public readonly partida = signal<PartidaTrivia | null>(null);
  public readonly tiempoRestante = signal<number>(20);
  public readonly puntaje = signal<number>(0);
  public readonly seleccionBloqueada = signal<boolean>(false);
  public readonly opcionSeleccionada = signal<string | null>(null);
  public readonly opcionCorrectaRevelada = signal<string | null>(null);
  public readonly ultimoResultado = signal<ResultadoTriviaResponse | null>(null);

  public readonly preguntaActual = computed<PreguntaTrivia | null>(() => {
    return this.partida()?.preguntaActual ?? null;
  });

  public iniciarPartida(
    categoria?: CategoriaTrivia,
    dificultad?: DificultadTrivia,
    cantidad: number = 5
  ): void {
    this.detenerTemporizador();
    this.resultadoRegistrado = false;
    this.respuestasCorrectasMap.clear();
    this.indiceActual = 0;

    // Filtrar o seleccionar preguntas del banco
    let candidatos = (
      this.gameBankService.triviaBank().length >= cantidad
        ? this.gameBankService.triviaBank()
        : BANCO_PREGUNTAS_TRIVIA
    ).slice();

    if (categoria) {
      const filtradas = candidatos.filter((p) => p.categoria === categoria);
      if (filtradas.length >= cantidad) {
        candidatos = filtradas;
      }
    }

    if (dificultad) {
      const filtradasPorDif = candidatos.filter((p) => p.dificultad === dificultad);
      if (filtradasPorDif.length >= cantidad) {
        candidatos = filtradasPorDif;
      }
    }

    // Barajar banco de candidatos
    candidatos = this.barajarArray([...candidatos]);
    const seleccionadas = candidatos.slice(0, Math.min(cantidad, candidatos.length));
    const totalPreguntas = seleccionadas.length;

    this.preguntasRonda = seleccionadas.map((item, index) => {
      this.respuestasCorrectasMap.set(item.idPregunta, item.opcionCorrecta);
      const opciones = this.barajarArray([item.opcionCorrecta, ...item.distractores]);

      const pregunta: PreguntaTrivia = {
        idPregunta: item.idPregunta,
        numero: index + 1,
        totalPreguntas,
        categoria: item.categoria,
        dificultad: item.dificultad,
        enunciado: item.enunciado,
        opciones,
        tiempoLimite: 20,
      };
      return pregunta;
    });

    const primeraPregunta = this.preguntasRonda[0] ?? null;

    const idPartida =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `partida-trivia-${Date.now()}`;

    const nuevaPartida: PartidaTrivia = {
      idPartida,
      categoria: categoria || 'CULTURA_GENERAL',
      dificultad: dificultad || 'FACIL',
      puntaje: 0,
      preguntaActual: primeraPregunta,
      estadoPartida: 'EN_PROGRESO',
      totalPreguntas,
      preguntasAcertadas: 0,
      preguntasErradas: 0,
    };

    this.partida.set(nuevaPartida);
    this.puntaje.set(0);
    this.tiempoRestante.set(20);
    this.seleccionBloqueada.set(false);
    this.opcionSeleccionada.set(null);
    this.opcionCorrectaRevelada.set(null);
    this.ultimoResultado.set(null);

    this.iniciarTemporizador();
    this.sincronizarConBackend(categoria, dificultad, cantidad);
  }

  private async sincronizarConBackend(
    categoria?: CategoriaTrivia,
    dificultad?: DificultadTrivia,
    cantidad: number = 5
  ): Promise<void> {
    if (!this.http) return;
    try {
      let params = new HttpParams().set('cantidad', String(cantidad));
      if (categoria) params = params.set('categoria', categoria);
      if (dificultad) params = params.set('dificultad', dificultad);
      const backend = await firstValueFrom(
        this.http.post<PartidaTrivia>(`/api/game/trivia/start`, {}, { params })
      );
      if (backend?.preguntas?.length) {
        this.preguntasRonda = [...backend.preguntas];
        this.respuestasCorrectasMap.clear();
        for (const pregunta of this.preguntasRonda) {
          if (pregunta.opcionCorrecta) {
            this.respuestasCorrectasMap.set(
              pregunta.idPregunta,
              pregunta.opcionCorrecta
            );
          }
        }
        this.partida.set(backend);
        this.indiceActual = 0;
        this.ultimoResultado.set(null);
      }
    } catch {
      // Usa el banco local solo si la partida persistida no está disponible.
    }
  }

  public responder(opcion: string): ResultadoTriviaResponse | null {
    const currentPartida = this.partida();
    const currentPregunta = this.preguntaActual();

    if (
      !currentPartida ||
      !currentPregunta ||
      currentPartida.estadoPartida !== 'EN_PROGRESO' ||
      this.seleccionBloqueada()
    ) {
      return null;
    }

    this.detenerTemporizador();
    this.seleccionBloqueada.set(true);
    this.opcionSeleccionada.set(opcion);

    const respuestaCorrecta =
      this.respuestasCorrectasMap.get(currentPregunta.idPregunta) || '';
    this.opcionCorrectaRevelada.set(respuestaCorrecta);

    const esCorrecta =
      opcion.trim().toLowerCase() === respuestaCorrecta.trim().toLowerCase();

    let puntosBase = 0;
    let bonificacionTiempo = 0;
    let puntosTotalesPregunta = 0;

    const segundosRestantes = Math.max(0, this.tiempoRestante());

    if (esCorrecta) {
      puntosBase = 100;
      bonificacionTiempo = segundosRestantes * 5;
      puntosTotalesPregunta = puntosBase + bonificacionTiempo;
      this.puntaje.update((p) => p + puntosTotalesPregunta);
    }

    const nuevoPuntajeAcumulado = this.puntaje();
    const esUltima = this.indiceActual >= this.preguntasRonda.length - 1;
    const siguientePregunta = esUltima ? null : this.preguntasRonda[this.indiceActual + 1];

    this.partida.update((p) => {
      if (!p) return null;
      return {
        ...p,
        puntaje: nuevoPuntajeAcumulado,
        preguntasAcertadas: esCorrecta ? p.preguntasAcertadas + 1 : p.preguntasAcertadas,
        preguntasErradas: !esCorrecta ? p.preguntasErradas + 1 : p.preguntasErradas,
      };
    });

    const resultado: ResultadoTriviaResponse = {
      esCorrecta,
      opcionCorrecta: respuestaCorrecta,
      puntosBase,
      bonificacionTiempo,
      puntosTotalesPregunta,
      nuevoPuntajeAcumulado,
      siguientePregunta,
      partidaFinalizada: esUltima,
    };

    this.ultimoResultado.set(resultado);
    return resultado;
  }

  public avanzarSiguientePregunta(): void {
    const current = this.partida();
    if (!current) {
      return;
    }

    if (this.indiceActual >= this.preguntasRonda.length - 1) {
      this.detenerTemporizador();
      this.partida.update((p) => {
        if (!p) return null;
        return {
          ...p,
          estadoPartida: 'COMPLETADA',
          preguntaActual: null,
        };
      });
      this.registrarResultadoSiAplica();
      return;
    }

    this.indiceActual++;
    const siguiente = this.preguntasRonda[this.indiceActual];

    this.partida.update((p) => {
      if (!p) return null;
      return {
        ...p,
        preguntaActual: siguiente,
      };
    });

    this.tiempoRestante.set(20);
    this.seleccionBloqueada.set(false);
    this.opcionSeleccionada.set(null);
    this.opcionCorrectaRevelada.set(null);
    this.ultimoResultado.set(null);

    this.iniciarTemporizador();
  }

  public reiniciarPartida(): void {
    const current = this.partida();
    const categoria = current?.categoria;
    const dificultad = current?.dificultad;
    const cantidad = current?.totalPreguntas || 5;
    this.iniciarPartida(categoria, dificultad, cantidad);
  }

  public detenerTemporizador(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public iniciarTemporizador(): void {
    this.detenerTemporizador();
    this.timerId = setInterval(() => {
      const tiempoActual = this.tiempoRestante();
      if (tiempoActual <= 1) {
        this.tiempoRestante.set(0);
        this.manejarTiempoAgotado();
      } else {
        this.tiempoRestante.set(tiempoActual - 1);
      }
    }, 1000);
  }

  private manejarTiempoAgotado(): void {
    this.detenerTemporizador();
    this.seleccionBloqueada.set(true);

    const currentPregunta = this.preguntaActual();
    const respuestaCorrecta = currentPregunta
      ? this.respuestasCorrectasMap.get(currentPregunta.idPregunta) || ''
      : '';
    this.opcionCorrectaRevelada.set(respuestaCorrecta);

    const esUltima = this.indiceActual >= this.preguntasRonda.length - 1;
    const siguientePregunta = esUltima ? null : this.preguntasRonda[this.indiceActual + 1];

    this.partida.update((p) => {
      if (!p) return null;
      return {
        ...p,
        preguntasErradas: p.preguntasErradas + 1,
      };
    });

    const resultado: ResultadoTriviaResponse = {
      esCorrecta: false,
      opcionCorrecta: respuestaCorrecta,
      puntosBase: 0,
      bonificacionTiempo: 0,
      puntosTotalesPregunta: 0,
      nuevoPuntajeAcumulado: this.puntaje(),
      siguientePregunta,
      partidaFinalizada: esUltima,
    };

    this.ultimoResultado.set(resultado);
  }

  private barajarArray<T>(items: T[]): T[] {
    const copia = [...items];
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  public ngOnDestroy(): void {
    this.detenerTemporizador();
  }

  private registrarResultadoSiAplica(): void {
    if (this.resultadoRegistrado || !this.http) return;
    const partida = this.partida();
    if (!partida) return;
    this.resultadoRegistrado = true;
    const ganada = partida.preguntasAcertadas === partida.totalPreguntas;
    void firstValueFrom(this.http.post(
      `/api/player/result`,
      {},
      { params: { puntaje: String(this.puntaje()), ganada: String(ganada) } }
    )).catch(() => undefined);
  }
}
