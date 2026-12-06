import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { LetraRosco, PartidaRosco, LETRAS_ROSCO } from '../models/rosco.model';
import { BANCO_PALABRAS_ROSCO, crearPartidaRoscoLocal } from './rosco.bank';
import { GameBankService } from './game-bank.service';

export type ModalidadRosco = 'COMPLETO' | 'REDUCIDO';

@Injectable({ providedIn: 'root' })
export class RoscoService implements OnDestroy {
  private readonly gameBankService = inject(GameBankService);
  private readonly http = inject(HttpClient, { optional: true });
  private timerId: ReturnType<typeof setInterval> | null = null;
  private respuestas = new Map<string, string>();
  private idPartida = 0;
  private feedbackTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private resultadoRegistrado = false;

  public readonly partida = signal<PartidaRosco | null>(null);
  public readonly tiempoRestante = signal<number>(120);
  public readonly modalidad = signal<ModalidadRosco>('COMPLETO');
  public readonly respuestaCorrectaRevelada = signal<string | null>(null);
  public readonly esperandoConfirmacion = computed(() => this.respuestaCorrectaRevelada() !== null);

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

  public iniciarPartida(tiempoInicial = 120, modalidad: ModalidadRosco = this.modalidad()): void {
    this.limpiarRespuestaRevelada();
    this.resultadoRegistrado = false;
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
    this.iniciarTemporizador();
    this.sincronizarConBackend(modalidad);
  }

  private async sincronizarConBackend(modalidad: ModalidadRosco): Promise<void> {
    if (!this.http) return;
    try {
      const backend = await firstValueFrom(
        this.http.post<PartidaRosco>(
          `/api/game/rosco/start`,
          {},
          { params: { modalidad } }
        )
      );
      if (backend?.letras?.length) {
        this.respuestas.clear();
        backend.letras.forEach((letra) => {
          // Respuestas persistidas no se exponen por seguridad; se conserva el banco local cargado.
        });
        this.partida.set(backend);
      }
    } catch {
      // Mantiene el banco local si el backend no tiene una partida disponible.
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
    if (!current || current.estadoPartida !== 'EN_PROGRESO' || this.esperandoConfirmacion()) return;
    this.avanzarLocal('PASADA', false);
  }

  public enviarRespuesta(respuesta: string): void {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || current.estadoPartida !== 'EN_PROGRESO' || this.esperandoConfirmacion()) return;

    const solucion = this.respuestas.get(actual.letra) ?? '';
    const esCorrecta = this.normalizarTexto(solucion) === this.normalizarTexto(respuesta);
    if (esCorrecta) {
      this.avanzarLocal('ACERTADA', true);
      return;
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
  }

  public pedirPista(): void {
    const current = this.partida();
    const actual = this.letraActual();
    if (!current || !actual || actual.pistaUsada || current.estadoPartida !== 'EN_PROGRESO' || this.esperandoConfirmacion()) return;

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
    this.limpiarRespuestaRevelada();
    this.detenerTemporizador();
    this.partida.update((current) => current?.estadoPartida === 'EN_PROGRESO'
      ? { ...current, estadoPartida: 'COMPLETADA' }
      : current);
    this.registrarResultadoSiAplica();
  }

  private registrarResultadoSiAplica(): void {
    if (this.resultadoRegistrado || !this.http) return;
    const partida = this.partida();
    if (!partida) return;
    this.resultadoRegistrado = true;
    const aciertos = partida.letras.filter((letra) => letra.estado === 'ACERTADA').length;
    const ganada = aciertos === partida.letras.length;
    void firstValueFrom(this.http.post(
      `/api/player/result`,
      {},
      { params: { puntaje: String(partida.puntaje), ganada: String(ganada) } }
    )).catch(() => undefined);
  }

  public reiniciarPartida(): void {
    this.iniciarPartida(120, this.modalidad());
  }

  public ngOnDestroy(): void {
    this.limpiarRespuestaRevelada();
    this.detenerTemporizador();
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
      this.registrarResultadoSiAplica();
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
        this.detenerTemporizador();
        this.partida.set({
          ...current,
          tiempoRestante: 0,
          indiceActual: -1,
          estadoPartida: 'TIEMPO_AGOTADO',
        });
        this.registrarResultadoSiAplica();
      } else {
        this.partida.set({ ...current, tiempoRestante: restante });
      }
    }, 1000);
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
      if (letras[indice].estado === 'PENDIENTE' || letras[indice].estado === 'PASADA') return indice;
    }
    return -1;
  }

  private normalizarTexto(texto: string): string {
    return (texto || '').trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
}
