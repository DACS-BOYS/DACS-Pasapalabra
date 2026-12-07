import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom, Subject, takeUntil, timeout } from 'rxjs';
import {
  CategoriaTrivia,
  DificultadTrivia,
  PartidaTrivia,
  PreguntaTrivia,
  ResultadoTriviaResponse,
} from '../models/trivia.model';
import { GameBankService } from './game-bank.service';
import { PendingGameCloseService } from './pending-game-close.service';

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
  private readonly pendingGameClose = inject(PendingGameCloseService);
  private readonly cancelarAcciones = new Subject<void>();
  private readonly http = inject(HttpClient, { optional: true });
  private backendActivo = false;
  private subjectPartida: string | null = null;
  private generacion = 0;
  private inicioPendiente: Promise<PartidaTrivia> | null = null;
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
  public readonly error = signal<string | null>(null);
  public readonly aviso = signal<string | null>(null);
  public readonly cargando = signal(false);
  public readonly mostrarResumen = signal(false);

  public readonly preguntaActual = computed<PreguntaTrivia | null>(() => {
    return this.partida()?.preguntaActual ?? null;
  });

  public iniciarPartida(
    categoria?: CategoriaTrivia,
    dificultad?: DificultadTrivia,
    cantidad: number = 5
  ): void {
    const generacion = ++this.generacion;
    this.detenerTemporizador();
    this.backendActivo = false;
    this.subjectPartida = null;
    this.error.set(null);
    this.aviso.set(null);
    this.mostrarResumen.set(false);
    if (!this.http) {
      this.iniciarLocal(categoria, dificultad, cantidad);
      return;
    }
    this.subjectPartida = this.pendingGameClose.capturarSubject();
    this.partida.set(null);
    this.cargando.set(true);
    let params = new HttpParams().set('cantidad', String(cantidad));
    if (categoria) params = params.set('categoria', categoria);
    if (dificultad) params = params.set('dificultad', dificultad);
    const inicio = firstValueFrom(this.http.post<PartidaTrivia>('/api/game/trivia/start', {}, { params }).pipe(timeout(10_000)));
    this.inicioPendiente = inicio;
    void inicio
      .then(partida => {
        if (generacion !== this.generacion) return;
        if (!partida.preguntaActual) throw new Error('Partida inválida');
        this.backendActivo = true;
        this.partida.set(partida);
        this.puntaje.set(partida.puntaje);
        this.indiceActual = 0;
        this.tiempoRestante.set(20);
        this.seleccionBloqueada.set(false);
        this.opcionSeleccionada.set(null);
        this.opcionCorrectaRevelada.set(null);
        this.ultimoResultado.set(null);
        this.iniciarTemporizador();
      })
      .catch(() => {
        if (generacion !== this.generacion) return;
        this.aviso.set('No se pudo iniciar Trivia en el servidor. La partida local no se registra en el ranking.');
        this.iniciarLocal(categoria, dificultad, cantidad);
      })
      .finally(() => {
        if (this.inicioPendiente === inicio) this.inicioPendiente = null;
        if (generacion === this.generacion) this.cargando.set(false);
      });
  }

  private iniciarLocal(
    categoria?: CategoriaTrivia,
    dificultad?: DificultadTrivia,
    cantidad: number = 5
  ): void {
    this.detenerTemporizador();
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
    this.opcionSeleccionada.set(opcion || null);
    if (this.backendActivo) {
      void this.responderBackend(currentPartida, currentPregunta, opcion);
      return null;
    }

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
        estadoPartida: esUltima ? 'COMPLETADA' : p.estadoPartida,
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
    if (current.estadoPartida === 'COMPLETADA') {
      this.partida.update(p => p ? { ...p, preguntaActual: null } : p);
      this.mostrarResumen.set(true);
      return;
    }
    if (this.backendActivo) {
      const resultado = this.ultimoResultado();
      if (!resultado || this.cargando() || this.error()) return;
      void this.avanzarBackend(current.idPartida);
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

  public reintentarConfirmacion(): void {
    const pregunta = this.preguntaActual();
    const partida = this.partida();
    if (!this.backendActivo || !partida || !pregunta || pregunta.numero !== pregunta.totalPreguntas
        || this.cargando() || !this.http) return;
    this.error.set(null);
    void this.recuperarRespuestaFinal(partida.idPartida, pregunta.idPregunta);
  }

  private async recuperarRespuestaFinal(id: string, preguntaId: string): Promise<void> {
    if (!this.http) return;
    const generacion = this.generacion;
    this.cargando.set(true);
    let reintentando = false;
    try {
      const estado = await firstValueFrom(this.http.get<PartidaTrivia>(
        `/api/game/trivia/${encodeURIComponent(id)}`).pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion !== this.generacion) return;
      if (estado.estadoPartida === 'COMPLETADA') {
        this.partida.set(estado);
        this.puntaje.set(estado.puntaje);
        this.mostrarResumen.set(true);
      } else if (estado.estadoPartida === 'EN_PROGRESO' && estado.preguntaActual?.idPregunta === preguntaId) {
        this.seleccionBloqueada.set(false);
        this.cargando.set(false);
        reintentando = true;
        this.responder(this.opcionSeleccionada() ?? '');
      } else {
        throw new Error('Estado inesperado');
      }
    } catch {
      if (generacion === this.generacion) this.error.set('No se pudo verificar el resultado. El estado en el servidor es desconocido.');
    } finally {
      if (generacion === this.generacion && !reintentando) this.cargando.set(false);
    }
  }

  public reiniciarPartida(): void {
    const current = this.partida();
    const categoria = current?.categoria;
    const dificultad = current?.dificultad;
    const cantidad = current?.totalPreguntas || 5;
    this.salirSinEsperar();
    this.iniciarPartida(categoria, dificultad, cantidad);
  }

  public salirSinEsperar(): void {
    const inicio = this.inicioPendiente;
    const actual = this.partida();
    const id = this.backendActivo && actual?.estadoPartida === 'EN_PROGRESO' ? actual.idPartida : undefined;
    const subject = this.subjectPartida;
    ++this.generacion;
    this.cancelarAcciones.next();
    this.detenerTemporizador();
    this.backendActivo = false;
    this.partida.set(null);
    this.cargando.set(false);
    this.error.set(null);
    this.cerrarEnSegundoPlano(id, inicio, subject);
  }

  private cerrarEnSegundoPlano(
    id: string | undefined,
    inicio: Promise<PartidaTrivia> | null,
    subject: string | null,
  ): void {
    if (id) {
      this.pendingGameClose.solicitarCierreDePropietario('trivia', id, subject);
      return;
    }
    if (!inicio) return;
    void inicio.then(iniciada => {
      if (iniciada.estadoPartida === 'EN_PROGRESO') {
        this.pendingGameClose.solicitarCierreDePropietario('trivia', iniciada.idPartida, subject);
      }
    }).catch(error => {
      console.error('Error técnico al identificar la partida de Trivia para su cierre.', error);
    });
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
    if (this.backendActivo) {
      this.responder('');
      return;
    }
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
        estadoPartida: esUltima ? 'COMPLETADA' : p.estadoPartida,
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
    ++this.generacion;
    this.detenerTemporizador();
  }

  private async responderBackend(partida: PartidaTrivia, pregunta: PreguntaTrivia, opcion: string): Promise<void> {
    if (!this.http) return;
    const generacion = this.generacion;
    this.cargando.set(true);
    try {
      const resultado = await firstValueFrom(this.http.post<ResultadoTriviaResponse>(
        '/api/game/trivia/responder', {
          idPartida: partida.idPartida, idPregunta: pregunta.idPregunta,
          opcionSeleccionada: opcion, tiempoRestante: this.tiempoRestante(),
        }).pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion !== this.generacion) return;
      if (resultado.partidaFinalizada !== (pregunta.numero === pregunta.totalPreguntas)) {
        throw new Error('Estado final incoherente');
      }
      this.puntaje.set(resultado.nuevoPuntajeAcumulado);
      this.opcionCorrectaRevelada.set(resultado.opcionCorrecta);
      this.ultimoResultado.set(resultado);
      this.partida.update(p => p ? {
        ...p, puntaje: resultado.nuevoPuntajeAcumulado,
        preguntasAcertadas: p.preguntasAcertadas + (resultado.esCorrecta ? 1 : 0),
        preguntasErradas: p.preguntasErradas + (resultado.esCorrecta ? 0 : 1),
        estadoPartida: resultado.partidaFinalizada ? 'COMPLETADA' : p.estadoPartida,
      } : p);
    } catch {
      if (generacion === this.generacion) this.error.set('No se pudo confirmar la respuesta. El estado en el servidor es desconocido.');
    } finally {
      if (generacion === this.generacion) this.cargando.set(false);
    }
  }

  private async avanzarBackend(id: string): Promise<void> {
    if (!this.http) return;
    const generacion = this.generacion;
    this.cargando.set(true);
    try {
      const partida = await firstValueFrom(this.http.post<PartidaTrivia>(
        `/api/game/trivia/${encodeURIComponent(id)}/siguiente`, {}).pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion !== this.generacion) return;
      if (partida.estadoPartida !== 'EN_PROGRESO' && partida.estadoPartida !== 'COMPLETADA') {
        throw new Error('La partida no está activa ni completada');
      }
      this.partida.set(partida);
      if (partida.estadoPartida === 'COMPLETADA') {
        this.detenerTemporizador();
        return;
      }
      this.tiempoRestante.set(20);
      this.seleccionBloqueada.set(false);
      this.opcionSeleccionada.set(null);
      this.opcionCorrectaRevelada.set(null);
      this.ultimoResultado.set(null);
      this.iniciarTemporizador();
    } catch {
      if (generacion === this.generacion) this.error.set('No se pudo confirmar el avance o el resultado en el servidor. El estado es desconocido.');
    } finally {
      if (generacion === this.generacion) this.cargando.set(false);
    }
  }
}
