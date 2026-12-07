import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  ModoJuegoRanking,
  PeriodoRanking,
  RangoArcade,
  RankingLeaderboard,
} from '../models/ranking.model';

@Injectable({ providedIn: 'root' })
export class RankingService {
  private readonly http = inject(HttpClient);
  private requestId = 0;

  public readonly activePeriodo = signal<PeriodoRanking>('SEMANAL');
  public readonly activeModo = signal<ModoJuegoRanking>('TODOS');
  public readonly leaderboard = signal<RankingLeaderboard | null>(null);
  public readonly cargando = signal(false);
  public readonly error = signal<string | null>(null);

  public calcularRango(puntaje: number): RangoArcade {
    if (puntaje >= 1500) return 'LEGENDARIO';
    if (puntaje >= 1000) return 'MAESTRO';
    if (puntaje >= 500) return 'VETERANO';
    return 'NOVATO';
  }

  public calcularPrecision(aciertos: number, total: number): number {
    return total <= 0 ? 0 : Math.round((aciertos / total) * 1000) / 10;
  }

  public async loadLeaderboard(
    periodo?: PeriodoRanking,
    modo?: ModoJuegoRanking,
  ): Promise<RankingLeaderboard | null> {
    const selPeriodo = periodo ?? this.activePeriodo();
    const selModo = modo ?? this.activeModo();
    const requestId = ++this.requestId;
    this.activePeriodo.set(selPeriodo);
    this.activeModo.set(selModo);
    this.leaderboard.set(null);
    this.error.set(null);
    this.cargando.set(true);

    try {
      const params = new HttpParams()
        .set('periodo', selPeriodo)
        .set('modo', selModo)
        .set('limit', '10');
      const data = await firstValueFrom(
        this.http.get<RankingLeaderboard>('/api/ranking/top', { params }),
      );
      if (!data || !Array.isArray(data.topJugadores) ||
          data.periodo !== selPeriodo || data.modoJuego !== selModo) {
        throw new Error('Respuesta de ranking inválida');
      }
      if (requestId === this.requestId) this.leaderboard.set(data);
      return data;
    } catch (error) {
      if (requestId === this.requestId) {
        this.error.set('No se pudo cargar el ranking. Intenta nuevamente más tarde.');
      }
      return null;
    } finally {
      if (requestId === this.requestId) this.cargando.set(false);
    }
  }
}
