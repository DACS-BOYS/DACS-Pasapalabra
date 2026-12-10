import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, Subject, takeUntil, timeout } from 'rxjs';
import { LetraRosco, PartidaRosco, LETRAS_ROSCO, ResultadoValidacionResponse, PistaReveladaResponse } from '../models/rosco.model';
import { BANCO_PALABRAS_ROSCO, crearPartidaRoscoLocal } from './rosco.bank';
import { GameBankService } from './game-bank.service';
import { PendingGameCloseService } from './pending-game-close.service';

export type ModalidadRosco = 'COMPLETO' | 'REDUCIDO';

@Injectable({ providedIn: 'root' })
export class RoscoService implements OnDestroy {
  private readonly gameBankService = inject(GameBankService);
  private readonly pendingGameClose = inject(PendingGameCloseService);
  private readonly cancelarAcciones = new Subject<void>();
  private readonly http = inject(HttpClient, { optional: true });
  private timerId: ReturnType<typeof setInterval> | null = null;
  private respuestas = new Map<string, string>();
  private idPartida = 0;
  private feedbackTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private generacion = 0;
  private backendActivo = false;
  private backendFinalizado = false;
  private inicioPendiente: Promise<PartidaRosco> | null = null;
  private subjectPartida: string | null = null;
  private pasadas = new Map<string, number>();

  public readonly partida = signal<PartidaRosco | null>(null);
  public readonly tiempoRestante = signal<number>(380);
  public readonly modalidad = signal<ModalidadRosco>('COMPLETO');
  public readonly respuestaCorrectaRevelada = signal<string | null>(null);
  public readonly esperandoConfirmacion = computed(() => this.respuestaCorrectaRevelada() !== null);
  public readonly ocupado = signal(false);
  public readonly error = signal<string | null>(null);
  public readonly errorRespuesta = signal<string | null>(null);
  public readonly aviso = signal<string | null>(null);
  public readonly resultadoConfirmado = signal(true);
  public readonly accionesBloqueadas = computed(() => this.ocupado() || this.esperandoConfirmacion() || this.error() !== null);

  public readonly letraActual = computed<LetraRosco | null>(() => {
    const partida = this.partida();
    if (!partida || partida.indiceActual < 0 || partida.indiceActual >= partida.letras.length) return null;
    return partida.letras[partida.indiceActual];
  });

  public readonly casillasActuales = computed<string[]>(() => {
    const actual = this.letraActual();
    if (!actual || actual.longitud <= 0) return [];
    return Array.from({ length: actual.longitud }, (_, index) => actual.letrasPista?.[index] || '_');
  });

  public iniciarPartida(tiempoInicial = 380, modalidad: ModalidadRosco = this.modalidad()): void {
    const anterior = this.partida();
    if (this.inicioPendiente || (this.backendActivo && !this.backendFinalizado
        && anterior?.estadoPartida === 'EN_PROGRESO')) {
      this.salirSinEsperar();
    }
    const generacion = ++this.generacion;
    this.backendActivo = false;
    this.backendFinalizado = false;
    this.resultadoConfirmado.set(true);
    this.pasadas.clear();
    this.error.set(null);
    this.errorRespuesta.set(null);
    this.aviso.set(null);
    this.ocupado.set(false);
    this.limpiarRespuestaRevelada();
    this.detenerTemporizador();
    this.modalidad.set(modalidad);
    this.tiempoRestante.set(Math.max(0, tiempoInicial));

    const letras = modalidad === 'COMPLETO' ? LETRAS_ROSCO : this.seleccionarLetrasReducidas();
    const nuevaPartida = crearPartidaRoscoLocal(
      this.tiempoRestante(),
      letras,
      `rosco-local-${++this.idPartida}`,
      this.gameBankService.roscoBank(),
    );
    this.respuestas = new Map(nuevaPartida.respuestas);
    this.partida.set(nuevaPartida.partida);
    this.sincronizarConBackend(modalidad, generacion);
  }

  private sincronizarConBackend(modalidad: ModalidadRosco, generacion: number): void {
    if (!this.http) {
      this.subjectPartida = null;
      this.iniciarTemporizador();
      return;
    }
    this.subjectPartida = this.pendingGameClose.capturarSubject();
    this.ocupado.set(true);
    const inicio = performance.now();
    const fallback = () => {
      if (generacion !== this.generacion) return;
      this.ocupado.set(false);
      this.aviso.set('No se pudo iniciar la partida en el servidor. La partida local no se registra en el ranking.');
      this.iniciarTemporizador();
    };
    try {
      let resolver!: (partida: PartidaRosco) => void;
      let rechazar!: (error: unknown) => void;
      const inicioPendiente = new Promise<PartidaRosco>((resolve, reject) => {
        resolver = resolve;
        rechazar = reject;
      });
      this.inicioPendiente = inicioPendiente;
      void inicioPendiente.catch(() => undefined)
        .finally(() => { if (this.inicioPendiente === inicioPendiente) this.inicioPendiente = null; });
      this.http.post<PartidaRosco>('/api/game/rosco/start', {}, { params: { modalidad } }).pipe(timeout(10_000)).subscribe({
        next: backend => {
          if (this.inicioPendiente === inicioPendiente) this.inicioPendiente = null;
          if (generacion === this.generacion) {
            if (!backend?.letras?.length) fallback();
            else {
              this.backendActivo = true;
              this.resultadoConfirmado.set(false);
              this.respuestas.clear();
              this.aplicarPartida(backend, inicio);
              this.ocupado.set(false);
              this.iniciarTemporizador();
            }
          }
          resolver(backend);
        },
        error: err => {
          if (this.inicioPendiente === inicioPendiente) this.inicioPendiente = null;
          fallback();
          rechazar(err);
        },
      });
    } catch {
      this.inicioPendiente = null;
      fallback();
    }
  }

  public seleccionarModalidad(modalidad: ModalidadRosco): void {
    if (modalidad !== this.modalidad()) this.iniciarPartida(120, modalidad);
  }

  public detenerTemporizador(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public limpiarRespuestaRevelada(): void {
    if (this.feedbackTimeoutId !== null) {
      clearTimeout(this.feedbackTimeoutId);
      this.feedbackTimeoutId = null;
    }
    this.respuestaCorrectaRevelada.set(null);
  }

  public pasarPalabra(): void {
    const current = this.partida();
    if (!current || current.estadoPartida !== 'EN_PROGRESO' || this.accionesBloqueadas()) return;
    this.limpiarErrorRespuesta();
    if (this.backendActivo) {
      void this.accionBackend<PartidaRosco>('/api/game/rosco/pass', { idPartida: current.idPartida, letra: this.letraActual()!.letra },
        (partida, inicio) => this.aplicarPartida(partida, inicio));
      return;
    }
    const letra = this.letraActual()!.letra;
    this.pasadas.set(letra, (this.pasadas.get(letra) ?? 0) + 1);
    this.avanzarLocal('PASADA', false);
  }

  public limpiarErrorRespuesta(): void {
    this.errorRespuesta.set(null);
  }

  public enviarRespuesta(respuesta: string): boolean {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || current.estadoPartida !== 'EN_PROGRESO' || this.accionesBloqueadas()) return false;
    if (respuesta.length > 255) {
      this.errorRespuesta.set('La respuesta supera el límite de 255 caracteres (UTF-16). Acortala para continuar.');
      return false;
    }
    this.limpiarErrorRespuesta();
    if (this.backendActivo) {
      void this.responderBackend(current, actual, respuesta);
      return true;
    }

    const solucion = this.respuestas.get(actual.letra) ?? '';
    const esCorrecta = this.normalizarTexto(solucion) === this.normalizarTexto(respuesta);
    if (esCorrecta) {
      this.avanzarLocal('ACERTADA', true);
      return true;
    }

    const letras = [...current.letras];
    letras[current.indiceActual] = { ...actual, estado: 'ERRADA' };
    this.detenerTemporizador();
    this.respuestaCorrectaRevelada.set(solucion);
    this.partida.set({ ...current, letras });

    this.feedbackTimeoutId = setTimeout(() => {
      this.respuestaCorrectaRevelada.set(null);
      this.feedbackTimeoutId = null;
      if (this.partida()?.estadoPartida === 'EN_PROGRESO') {
        this.avanzarLocal('ERRADA', false);
        if (this.partida()?.estadoPartida === 'EN_PROGRESO') {
          this.iniciarTemporizador();
        }
      }
    }, 1800);
    return true;
  }

  public pedirPista(): void {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || actual.pistaUsada || current.letras.filter((letra) => letra.pistaUsada).length >= 3 || current.estadoPartida !== 'EN_PROGRESO' || this.accionesBloqueadas()) return;

    if (this.backendActivo) {
      void this.accionBackend<PistaReveladaResponse>('/api/game/rosco/hint', { idPartida: current.idPartida, letra: actual.letra }, (pista) => {
        const letras = [...current.letras];
        letras[current.indiceActual] = { ...actual, letrasPista: pista.letrasReveladas, pistaUsada: true, puntosPotenciales: pista.puntajePotencial };
        this.partida.update((p) => p ? { ...p, letras } : p);
      });
      return;
    }

    const solucion = this.respuestas.get(actual.letra) ?? '';
    const posicion = actual.letrasPista?.findIndex((letra) => !letra) ?? -1;
    if (posicion < 0) return;

    const letras = [...current.letras];
    const letrasPista = [...(actual.letrasPista ?? Array.from({ length: actual.longitud }, () => null))];
    letrasPista[posicion] = [...solucion][posicion];
    letras[current.indiceActual] = {
      ...actual,
      letrasPista,
      pistaUsada: true,
      puntosPotenciales: 50,
    };
    this.partida.set({ ...current, letras });
  }

  public finalizarPartida(): void {
    this.salirSinEsperar();
  }

  public salirSinEsperar(): void {
    const inicio = this.inicioPendiente;
    const partida = this.partida();
    const id = this.backendActivo && !this.backendFinalizado && partida?.estadoPartida === 'EN_PROGRESO'
      ? partida.idPartida : undefined;
    const subject = this.subjectPartida;
    ++this.generacion;
    this.cancelarAcciones.next();
    this.limpiarRespuestaRevelada();
    this.detenerTemporizador();
    this.backendActivo = false;
    this.partida.set(null);
    this.ocupado.set(false);
    this.error.set(null);
    this.cerrarEnSegundoPlano(id, inicio, subject);
  }

  private cerrarEnSegundoPlano(
    id: string | undefined,
    inicio: Promise<PartidaRosco> | null,
    subject: string | null,
  ): void {
    if (id) {
      this.pendingGameClose.solicitarCierreDePropietario('rosco', id, subject);
      return;
    }
    if (!inicio) return;
    void inicio.then(iniciada => {
      if (iniciada.estadoPartida === 'EN_PROGRESO') {
        this.pendingGameClose.solicitarCierreDePropietario('rosco', iniciada.idPartida, subject);
      }
    }).catch(error => {
      console.error('Error técnico al identificar la partida de Rosco para su cierre.', error);
    });
  }

  public reiniciarPartida(): void {
    this.iniciarPartida(120, this.modalidad());
  }

  public ngOnDestroy(): void {
    ++this.generacion;
    this.limpiarRespuestaRevelada();
    this.detenerTemporizador();
  }

  private aplicarPartida(partida: PartidaRosco, inicio: number = performance.now()): void {
    const restante = Math.ceil(Math.max(0, partida.tiempoRestante * 1000 - (performance.now() - inicio)) / 1000);
    this.partida.set({ ...partida, tiempoRestante: restante });
    this.tiempoRestante.set(restante);
    if (partida.estadoPartida !== 'EN_PROGRESO') {
      this.detenerTemporizador();
      if (this.backendActivo && (partida.estadoPartida === 'COMPLETADA' || partida.estadoPartida === 'TIEMPO_AGOTADO')) {
        this.backendFinalizado = true;
        this.resultadoConfirmado.set(true);
      }
    }
  }

  private async accionBackend<T>(url: string, body: object, aplicar: (resultado: T, inicio: number) => void): Promise<void> {
    if (!this.http) return;
    const generacion = this.generacion;
    const inicio = performance.now();
    this.ocupado.set(true);
    try {
      const resultado = await firstValueFrom(this.http.post<T>(url, body).pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion === this.generacion) aplicar(resultado, inicio);
    } catch {
      if (generacion === this.generacion) this.fallarSincronizacion();
    } finally {
      if (generacion === this.generacion) this.ocupado.set(false);
    }
  }

  private async responderBackend(current: PartidaRosco, actual: LetraRosco, respuesta: string): Promise<void> {
    if (!this.http) return;
    const generacion = this.generacion;
    this.ocupado.set(true);
    try {
      const resultado = await firstValueFrom(this.http.post<ResultadoValidacionResponse>(
        '/api/game/rosco/validate', { idPartida: current.idPartida, letra: actual.letra, respuesta })
        .pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion !== this.generacion) return;
      if (typeof resultado.esCorrecta !== 'boolean' || (!resultado.esCorrecta && !resultado.palabraSolucion)) {
        throw new Error('Respuesta inválida');
      }
      if (resultado.partidaFinalizada) {
        this.backendFinalizado = true;
        this.resultadoConfirmado.set(true);
      }
      if (!resultado.esCorrecta) {
        this.detenerTemporizador();
        this.tiempoRestante.set(resultado.tiempoRestante);
        const letras = [...current.letras];
        letras[current.indiceActual] = { ...actual, estado: 'ERRADA' };
        this.partida.update((p) => p ? { ...p, letras } : p);
        this.respuestaCorrectaRevelada.set(resultado.palabraSolucion);
        this.feedbackTimeoutId = setTimeout(() => {
          this.feedbackTimeoutId = null;
          void this.reanudarBackend(current.idPartida, generacion);
        }, 1800);
      } else {
        const inicio = performance.now();
        const estado = await firstValueFrom(this.http.get<PartidaRosco>(`/api/game/rosco/${encodeURIComponent(current.idPartida)}`)
          .pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
        if (generacion === this.generacion) this.aplicarPartida(estado, inicio);
      }
    } catch {
      if (generacion === this.generacion) this.fallarSincronizacion();
    } finally {
      if (generacion === this.generacion) this.ocupado.set(false);
    }
  }

  private async reanudarBackend(id: string, generacion: number): Promise<void> {
    if (!this.http || generacion !== this.generacion) return;
    this.ocupado.set(true);
    const indiceRevelado = this.partida()?.indiceActual;
    try {
      const inicio = performance.now();
      const estado = await firstValueFrom(this.http.post<PartidaRosco>(`/api/game/rosco/${encodeURIComponent(id)}/resume`, {})
        .pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion !== this.generacion) return;
      this.respuestaCorrectaRevelada.set(null);
      this.aplicarPartida(estado, inicio);
      if (estado.estadoPartida === 'EN_PROGRESO') this.iniciarTemporizador();
    } catch {
      if (generacion !== this.generacion) return;
      try {
        const inicio = performance.now();
        const estado = await firstValueFrom(this.http.get<PartidaRosco>(`/api/game/rosco/${encodeURIComponent(id)}`)
          .pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
        if (generacion !== this.generacion) return;
        if (estado.estadoPartida === 'EN_PROGRESO' && estado.indiceActual === indiceRevelado) {
          this.fallarSincronizacion();
          return;
        }
        this.respuestaCorrectaRevelada.set(null);
        this.aplicarPartida(estado, inicio);
        if (estado.estadoPartida === 'EN_PROGRESO') this.iniciarTemporizador();
      } catch {
        if (generacion === this.generacion) this.fallarSincronizacion();
      }
    } finally {
      if (generacion === this.generacion) this.ocupado.set(false);
    }
  }

  private fallarSincronizacion(): void {
    this.detenerTemporizador();
    this.error.set(this.backendFinalizado
      ? 'El resultado se registró, pero no se pudo actualizar la pantalla.'
      : 'No se pudo sincronizar la partida. El estado en el servidor es desconocido.');
  }

  private avanzarLocal(estado: 'PASADA' | 'ACERTADA' | 'ERRADA', sumarPuntos: boolean): void {
    const current = this.partida();
    if (!current) return;

    const indiceActual = current.indiceActual;
    const letras = [...current.letras];
    letras[indiceActual] = { ...letras[indiceActual], estado };
    const siguiente = this.buscarSiguienteIndice(letras, indiceActual);
    const puntaje = current.puntaje + (
      sumarPuntos ? (letras[indiceActual].puntosPotenciales ?? 100) : 0
    );

    if (siguiente === -1) {
      this.detenerTemporizador();
      this.partida.set({ ...current, puntaje, letras, estadoPartida: 'COMPLETADA' });
      return;
    }

    letras[siguiente] = { ...letras[siguiente], estado: 'ACTUAL' };
    this.partida.set({ ...current, puntaje, letras, indiceActual: siguiente });
  }

  private iniciarTemporizador(): void {
    this.detenerTemporizador();
    this.timerId = setInterval(() => {
      const current = this.partida();
      if (!current || current.estadoPartida !== 'EN_PROGRESO') {
        this.detenerTemporizador();
        return;
      }

      const restante = Math.max(0, this.tiempoRestante() - 1);
      this.tiempoRestante.set(restante);
      if (restante === 0) {
        if (this.backendActivo && this.ocupado()) return;
        if (this.backendActivo && this.http) {
          this.detenerTemporizador();
          void this.consultarFinPorTiempo(current.idPartida);
          return;
        }
        this.detenerTemporizador();
        this.partida.set({
          ...current,
          tiempoRestante: 0,
          indiceActual: -1,
          estadoPartida: 'TIEMPO_AGOTADO',
        });
      } else {
        this.partida.set({ ...current, tiempoRestante: restante });
      }

    }, 1000);
  }

  private async consultarFinPorTiempo(id: string): Promise<void> {
    if (!this.http) return;
    const generacion = this.generacion;
    this.ocupado.set(true);
    try {
      const inicio = performance.now();
      const estado = await firstValueFrom(this.http.get<PartidaRosco>(`/api/game/rosco/${encodeURIComponent(id)}`)
        .pipe(timeout(10_000), takeUntil(this.cancelarAcciones)));
      if (generacion !== this.generacion) return;
      this.aplicarPartida(estado, inicio);
      if (estado.estadoPartida === 'EN_PROGRESO') this.iniciarTemporizador();
    } catch {
      if (generacion === this.generacion) this.fallarSincronizacion();
    } finally {
      if (generacion === this.generacion) this.ocupado.set(false);
    }
  }

  private seleccionarLetrasReducidas(): readonly string[] {
    const seleccionadas = new Set<string>();
    const letrasMezcladas = [...LETRAS_ROSCO];
    for (let indice = letrasMezcladas.length - 1; indice > 0; indice--) {
      const aleatorio = Math.floor(Math.random() * (indice + 1));
      [letrasMezcladas[indice], letrasMezcladas[aleatorio]] = [
        letrasMezcladas[aleatorio],
        letrasMezcladas[indice],
      ];
    }
    for (const letra of letrasMezcladas.slice(0, Math.ceil(LETRAS_ROSCO.length / 2))) {
      seleccionadas.add(letra);
    }
    return LETRAS_ROSCO.filter((letra) => seleccionadas.has(letra));
  }

  private buscarSiguienteIndice(letras: LetraRosco[], desdeIndice: number): number {
    for (let offset = 1; offset <= letras.length; offset++) {
      const indice = (desdeIndice + offset) % letras.length;
      if (letras[indice].estado === 'PENDIENTE') return indice;
    }
    for (let offset = 1; offset <= letras.length; offset++) {
      const indice = (desdeIndice + offset) % letras.length;
      if (letras[indice].estado === 'PASADA' && this.pasadas.get(letras[indice].letra) === 1) return indice;
    }
    return -1;
  }

  private normalizarTexto(texto: string): string {
    return (texto || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
}
