import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { catchError, finalize, of, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EstadoPartida,
  LetraRosco,
  PartidaRosco,
  PistaReveladaResponse,
  PrefijoLetra,
  ResultadoValidacionResponse,
} from '../models/rosco.model';
import { crearPartidaRoscoMock } from './rosco.mock';

export type ModalidadRosco = 'COMPLETO' | 'REDUCIDO';

@Injectable({ providedIn: 'root' })
export class RoscoService implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/game/rosco`;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private respuestasMock = new Map<string, string>();
  private usandoMock = false;

  public readonly partida = signal<PartidaRosco | null>(null);
  public readonly tiempoRestante = signal<number>(120);
  public readonly modalidad = signal<ModalidadRosco>('COMPLETO');
  public readonly operacionEnCurso = signal(false);
  public readonly modoRespaldo = signal(false);
  public readonly error = signal<string | null>(null);

  public readonly letraActual = computed<LetraRosco | null>(() => {
    const p = this.partida();
    if (!p || p.indiceActual < 0 || p.indiceActual >= p.letras.length) return null;
    return p.letras[p.indiceActual];
  });

  public readonly casillasActuales = computed<string[]>(() => {
    const actual = this.letraActual();
    if (!actual || actual.longitud <= 0) return [];
    return Array.from({ length: actual.longitud }, (_, i) => actual.letrasPista?.[i] || '_');
  });

  public iniciarPartida(tiempoInicial = 120, modalidad: ModalidadRosco = this.modalidad()): void {
    this.detenerTemporizador();
    this.modalidad.set(modalidad);
    this.tiempoRestante.set(tiempoInicial);
    this.partida.set(null);
    this.error.set(null);
    this.usandoMock = false;
    this.modoRespaldo.set(false);
    this.respuestasMock.clear();
    this.operacionEnCurso.set(true);

    this.http.post<PartidaRosco>(`${this.endpoint}/start?modalidad=${modalidad}`, {}).pipe(
      finalize(() => this.operacionEnCurso.set(false)),
    ).subscribe({
      next: (partida) => {
        this.sincronizarPartida(partida, tiempoInicial);
        this.iniciarTemporizador();
      },
      error: (error: HttpErrorResponse) => {
        if (this.endpointNoDisponible(error)) {
          this.iniciarFallback(tiempoInicial);
          return;
        }
        this.error.set('No se pudo iniciar la ronda. Intentá nuevamente.');
      },
    });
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

  public pasarPalabra(): void {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || current.estadoPartida !== 'EN_PROGRESO' || this.operacionEnCurso()) return;
    if (this.usandoMock) {
      this.avanzarLocal('PASADA', false);
      return;
    }

    this.ejecutarMutacion(
      this.http.post<PartidaRosco>(`${this.endpoint}/pass`, {
        idPartida: current.idPartida,
        letra: actual.letra,
      }),
      current.tiempoRestante,
    );
  }

  public enviarRespuesta(respuesta: string): void {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || current.estadoPartida !== 'EN_PROGRESO' || this.operacionEnCurso()) return;
    if (this.usandoMock) {
      this.validarLocal(respuesta);
      return;
    }

    this.operacionEnCurso.set(true);
    this.error.set(null);
    this.http.post<ResultadoValidacionResponse>(`${this.endpoint}/validate`, {
      idPartida: current.idPartida,
      letra: actual.letra,
      respuesta,
      conPista: actual.pistaUsada ?? false,
    }).pipe(
      switchMap(() => this.http.get<PartidaRosco>(`${this.endpoint}/${current.idPartida}`)),
      finalize(() => this.operacionEnCurso.set(false)),
    ).subscribe({
      next: (partida) => this.aplicarPartidaSinReiniciarReloj(partida),
      error: () => this.error.set('No se pudo validar la respuesta. Intentá nuevamente.'),
    });
  }

  public pedirPista(): void {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || actual.pistaUsada || current.estadoPartida !== 'EN_PROGRESO' || this.operacionEnCurso()) return;
    if (this.usandoMock) {
      this.revelarPistaMock(current, actual);
      return;
    }

    this.ejecutarMutacion(
      this.http.post<PistaReveladaResponse>(`${this.endpoint}/hint`, {
        idPartida: current.idPartida,
        letra: actual.letra,
      }),
      current.tiempoRestante,
      (response) => this.aplicarPista(response),
    );
  }

  public responder(acierto: boolean): void {
    if (this.usandoMock && this.partida()?.estadoPartida === 'EN_PROGRESO') {
      this.validarLocal(acierto ? this.respuestasMock.get(this.letraActual()?.letra ?? '') ?? '' : '');
    }
  }

  public finalizarPartida(): void {
    const current = this.partida();
    this.detenerTemporizador();
    if (!current || this.usandoMock || this.operacionEnCurso()) return;
    this.enviarFinalizacion(current, current.estadoPartida);
  }

  public reiniciarPartida(): void {
    const current = this.partida();
    if (current && !this.usandoMock && current.estadoPartida === 'EN_PROGRESO') {
      this.detenerTemporizador();
      this.operacionEnCurso.set(true);
      this.http.post<PartidaRosco>(`${this.endpoint}/${current.idPartida}/finish`, {}).pipe(
        finalize(() => {
          this.operacionEnCurso.set(false);
          this.iniciarPartida(120, this.modalidad());
        }),
        catchError(() => of(null)),
      ).subscribe();
      return;
    }
    this.iniciarPartida(120, this.modalidad());
  }

  public ngOnDestroy(): void {
    this.detenerTemporizador();
  }

  private ejecutarMutacion<T>(
    request: import('rxjs').Observable<T>,
    tiempoLocal: number,
    aplicar?: (response: T) => void,
  ): void {
    this.operacionEnCurso.set(true);
    this.error.set(null);
    request.pipe(finalize(() => this.operacionEnCurso.set(false))).subscribe({
      next: (response) => {
        if (aplicar) aplicar(response);
        else this.sincronizarPartida(response as PartidaRosco, tiempoLocal);
        this.comprobarFin();
      },
      error: () => this.error.set('No se pudo actualizar la ronda. Intentá nuevamente.'),
    });
  }

  private aplicarPartidaSinReiniciarReloj(partida: PartidaRosco): void {
    const tiempo = this.tiempoRestante();
    this.sincronizarPartida(partida, tiempo);
    this.comprobarFin();
  }

  private sincronizarPartida(partida: PartidaRosco, tiempoLocal: number): void {
    const letras = (partida.letras ?? []).map((letra) => {
      const { palabra: _respuesta, ...datosPublicos } = letra as LetraRosco & { palabra?: string };
      return {
        ...datosPublicos,
        prefijo: this.normalizarPrefijo(datosPublicos.prefijo),
        letrasPista: datosPublicos.letrasPista ?? Array.from({ length: datosPublicos.longitud }, () => null),
        pistaUsada: datosPublicos.pistaUsada ?? false,
        puntosPotenciales: datosPublicos.puntosPotenciales ?? (datosPublicos.pistaUsada ? 50 : 100),
      };
    });
    const estadoPartida = this.normalizarEstado(partida.estadoPartida);
    const tiempo = estadoPartida === 'TIEMPO_AGOTADO' ? 0 : tiempoLocal;
    this.tiempoRestante.set(tiempo);
    this.partida.set({ ...partida, letras, estadoPartida, tiempoRestante: tiempo });
    if (estadoPartida !== 'EN_PROGRESO') this.detenerTemporizador();
  }

  private normalizarPrefijo(prefijo: unknown): PrefijoLetra {
    return prefijo === 'CONTIENE' ? 'CONTIENE' : 'EMPIEZA_CON';
  }

  private normalizarEstado(estado: EstadoPartida | string): EstadoPartida {
    if (estado === 'FINALIZADA') return 'COMPLETADA';
    if (estado === 'COMPLETADA' || estado === 'TIEMPO_AGOTADO') return estado;
    return 'EN_PROGRESO';
  }

  private iniciarFallback(tiempoInicial: number): void {
    this.usandoMock = true;
    this.modoRespaldo.set(true);
    const fallback = crearPartidaRoscoMock(tiempoInicial);
    this.respuestasMock = fallback.respuestas;
    this.partida.set(fallback.partida);
    this.iniciarTemporizador();
  }

  private endpointNoDisponible(error: HttpErrorResponse): boolean {
    return error.status === 0 || error.status === 404 || error.status === 501;
  }

  private validarLocal(respuesta: string): void {
    const actual = this.letraActual();
    if (!actual) return;
    const esCorrecta = this.normalizarTexto(this.respuestasMock.get(actual.letra) ?? '') === this.normalizarTexto(respuesta);
    this.avanzarLocal(esCorrecta ? 'ACERTADA' : 'ERRADA', esCorrecta);
  }

  private avanzarLocal(estado: 'PASADA' | 'ACERTADA' | 'ERRADA', sumarPuntos: boolean): void {
    const current = this.partida();
    if (!current) return;
    const indiceActual = current.indiceActual;
    const letras = [...current.letras];
    letras[indiceActual] = { ...letras[indiceActual], estado };
    const siguiente = this.buscarSiguienteIndice(letras, indiceActual);
    if (siguiente === -1) {
      this.detenerTemporizador();
      this.partida.set({
        ...current,
        puntaje: current.puntaje + (sumarPuntos ? (letras[indiceActual].puntosPotenciales ?? 100) : 0),
        letras,
        estadoPartida: 'COMPLETADA',
      });
      return;
    }
    letras[siguiente] = { ...letras[siguiente], estado: 'ACTUAL' };
    this.partida.set({
      ...current,
      puntaje: current.puntaje + (sumarPuntos ? (letras[indiceActual].puntosPotenciales ?? 100) : 0),
      letras,
      indiceActual: siguiente,
    });
  }

  private revelarPistaMock(current: PartidaRosco, actual: LetraRosco): void {
    const solucion = this.respuestasMock.get(actual.letra) ?? '';
    const posicion = actual.letrasPista?.findIndex((letra) => !letra) ?? 0;
    if (posicion < 0) return;
    const letras = [...current.letras];
    const pistas = [...(actual.letrasPista ?? [])];
    pistas[posicion] = [...solucion][posicion] ?? actual.letra;
    letras[current.indiceActual] = { ...actual, letrasPista: pistas, pistaUsada: true, puntosPotenciales: 50 };
    this.partida.set({ ...current, letras });
  }

  private aplicarPista(response: PistaReveladaResponse): void {
    const current = this.partida();
    if (!current) return;
    const actual = current.letras[current.indiceActual];
    if (!actual) return;
    const letras = [...current.letras];
    const pistas = response.letrasReveladas?.length
      ? response.letrasReveladas
      : [...(actual.letrasPista ?? Array.from({ length: actual.longitud }, () => null))];
    if (!response.letrasReveladas?.length) pistas[response.posicion] = response.letraPista;
    letras[current.indiceActual] = {
      ...actual,
      letrasPista: pistas,
      pistaUsada: true,
      puntosPotenciales: response.puntajePotencial ?? 50,
    };
    this.partida.set({ ...current, letras });
  }

  private comprobarFin(): void {
    const current = this.partida();
    if (!current || current.estadoPartida === 'EN_PROGRESO') return;
    this.detenerTemporizador();
    if (current.estadoPartida === 'COMPLETADA') this.enviarFinalizacion(current, 'COMPLETADA');
  }

  private enviarFinalizacion(current: PartidaRosco, estadoLocal: EstadoPartida): void {
    this.http.post<PartidaRosco>(`${this.endpoint}/${current.idPartida}/finish`, {}).subscribe({
      next: (partida) => {
        this.sincronizarPartida(partida, this.tiempoRestante());
        if (estadoLocal === 'TIEMPO_AGOTADO') {
          this.partida.update((p) => p ? { ...p, estadoPartida: 'TIEMPO_AGOTADO', tiempoRestante: 0 } : null);
          this.tiempoRestante.set(0);
        }
      },
      error: () => this.error.set('La ronda terminó, pero no se pudo guardar su finalización.'),
    });
  }

  private iniciarTemporizador(): void {
    this.detenerTemporizador();
    this.timerId = setInterval(() => {
      const tiempo = this.tiempoRestante();
      if (tiempo <= 1) {
        this.detenerTemporizador();
        this.tiempoRestante.set(0);
        const current = this.partida();
        if (current?.estadoPartida === 'EN_PROGRESO') {
          this.partida.set({ ...current, tiempoRestante: 0, estadoPartida: 'TIEMPO_AGOTADO' });
          if (!this.usandoMock) this.enviarFinalizacion({ ...current, tiempoRestante: 0 }, 'TIEMPO_AGOTADO');
        }
      } else {
        const restante = tiempo - 1;
        this.tiempoRestante.set(restante);
        this.partida.update((current) => current?.estadoPartida === 'EN_PROGRESO'
          ? { ...current, tiempoRestante: restante }
          : current);
      }
    }, 1000);
  }

  private buscarSiguienteIndice(letras: LetraRosco[], desdeIndice: number): number {
    for (let i = 1; i <= letras.length; i++) {
      const idx = (desdeIndice + i) % letras.length;
      if (letras[idx].estado === 'PENDIENTE' || letras[idx].estado === 'PASADA') return idx;
    }
    return -1;
  }

  private normalizarTexto(texto: string): string {
    return (texto || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
}
