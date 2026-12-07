import { Injectable, InjectionToken, OnDestroy, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';

type GameMode = 'trivia' | 'rosco';

interface PendingGameClose {
  mode: GameMode;
  id: string;
  subject: string | null;
}

export const PENDING_GAME_CLOSE_SUBJECT = new InjectionToken<() => string | null>(
  'PENDING_GAME_CLOSE_SUBJECT',
);

@Injectable({ providedIn: 'root' })
export class PendingGameCloseService implements OnDestroy {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly getSubject = inject(PENDING_GAME_CLOSE_SUBJECT, { optional: true });
  private readonly pending = new Map<string, PendingGameClose>(this.readStoredClosures());
  private readonly inFlight = new Set<string>();
  private readonly warned = new Set<string>();
  private readonly retries = new Map<string, number>();
  private readonly retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly retryOnConnection = (): void => {
    for (const timer of this.retryTimers.values()) clearTimeout(timer);
    this.retryTimers.clear();
    this.retries.clear();
    this.retryPending();
  };
  private readonly maxAutomaticRetries = 2;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.retryOnConnection);
      window.addEventListener('pageshow', this.retryOnConnection);
    }
  }

  public ngOnDestroy(): void {
    for (const timer of this.retryTimers.values()) clearTimeout(timer);
    this.retryTimers.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.retryOnConnection);
      window.removeEventListener('pageshow', this.retryOnConnection);
    }
  }

  public solicitarCierre(mode: GameMode, id: string): void {
    this.solicitarCierreDePropietario(mode, id, this.currentSubject());
  }

  public solicitarCierreDePropietario(mode: GameMode, id: string, subject: string | null): void {
    if (!subject) {
      this.warnOnce(`${mode}:${id}:anonymous`,
        `No se puede reintentar el cierre de ${mode}: no se pudo verificar el sub propietario.`);
      return;
    }
    const cierre = { mode, id, subject };
    const key = this.key(cierre);
    this.pending.set(key, cierre);
    this.persistClosures();
    this.retryPending();
  }

  public capturarSubject(): string | null {
    return this.currentSubject();
  }

  public retryPending(): void {
    if (!this.http) return;
    const subject = this.currentSubject();
    for (const [key, cierre] of this.pending) {
      if (!cierre.subject) {
        this.warnOnce(key, `Se omite el cierre pendiente de ${cierre.mode}: falta el sub propietario.`);
        continue;
      }
      if (cierre.subject !== subject) {
        this.warnOnce(key, `Se omite el cierre pendiente de ${cierre.mode}: pertenece a otra identidad autenticada.`);
        continue;
      }
      if (this.inFlight.has(key)) continue;
      this.inFlight.add(key);
      void this.enviarCierre(cierre)
        .then(() => {
          this.pending.delete(key);
          this.retries.delete(key);
          this.warned.delete(key);
          const timer = this.retryTimers.get(key);
          if (timer !== undefined) clearTimeout(timer);
          this.retryTimers.delete(key);
          this.persistClosures();
        })
        .catch(error => {
          console.error(`Error técnico al cerrar ${cierre.mode} en segundo plano.`, error);
          this.programarReintento(key);
        })
        .finally(() => this.inFlight.delete(key));
    }
  }

  private async enviarCierre(cierre: PendingGameClose): Promise<void> {
    const http = this.http;
    if (!http) return;
    const ruta = cierre.mode === 'trivia'
      ? `/api/game/trivia/${encodeURIComponent(cierre.id)}/finalizar`
      : `/api/game/rosco/${encodeURIComponent(cierre.id)}/finish`;
    const partida = await firstValueFrom(
      http.post<{ estadoPartida?: string }>(ruta, {}).pipe(timeout(10_000)),
    );
    const estadosTerminales = cierre.mode === 'trivia'
      ? ['ABANDONADA', 'COMPLETADA', 'TIEMPO_AGOTADO']
      : ['FINALIZADA', 'COMPLETADA', 'TIEMPO_AGOTADO'];
    if (!partida?.estadoPartida || !estadosTerminales.includes(partida.estadoPartida)) {
      throw new Error('El servidor no confirmó un estado terminal para la partida.');
    }
  }

  private readStoredClosures(): Array<[string, PendingGameClose]> {
    try {
      const stored = sessionStorage.getItem('dacs.pending-game-closures');
      if (!stored) return [];
      const closures: unknown = JSON.parse(stored);
      if (!Array.isArray(closures)) return [];
      return closures.flatMap((item): Array<[string, PendingGameClose]> => {
        const subject = (item as PendingGameClose | null)?.subject;
        if (
          typeof item === 'object' &&
          item !== null &&
          ((item as PendingGameClose).mode === 'trivia' || (item as PendingGameClose).mode === 'rosco') &&
          typeof (item as PendingGameClose).id === 'string' &&
          (item as PendingGameClose).id.length > 0 &&
          (typeof subject === 'string' || subject === null || subject === undefined)
        ) {
          const cierre = { ...(item as PendingGameClose), subject: subject ?? null };
          return [[this.key(cierre), cierre]];
        }
        return [];
      });
    } catch {
      return [];
    }
  }

  private persistClosures(): void {
    try {
      if (this.pending.size === 0) sessionStorage.removeItem('dacs.pending-game-closures');
      else sessionStorage.setItem('dacs.pending-game-closures', JSON.stringify([...this.pending.values()]));
    } catch {
      // La cola en memoria sigue permitiendo reintentos durante esta sesión.
    }
  }

  private key(cierre: PendingGameClose): string {
    return `${cierre.mode}:${cierre.id}:${cierre.subject ?? 'anonymous'}`;
  }

  private currentSubject(): string | null {
    try {
      return this.getSubject?.()?.trim() || null;
    } catch {
      return null;
    }
  }

  private programarReintento(key: string): void {
    const retries = this.retries.get(key) ?? 0;
    if (retries >= this.maxAutomaticRetries) return;
    const nextRetry = retries + 1;
    this.retries.set(key, nextRetry);
    const timer = setTimeout(() => {
      this.retryTimers.delete(key);
      this.retryPending();
    }, 1000 * 2 ** (nextRetry - 1));
    this.retryTimers.set(key, timer);
  }

  private warnOnce(key: string, message: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.error(message);
  }
}
