import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RankingService } from './ranking.service';
import { RankingLeaderboard } from '../models/ranking.model';

describe('RankingService', () => {
  let service: RankingService;
  let http: HttpTestingController;
  const empty: RankingLeaderboard = {
    periodo: 'SEMANAL', modoJuego: 'TODOS', totalJugadores: 0,
    topJugadores: [], posicionUsuarioActual: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RankingService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('conserva una respuesta vacía sin inventar jugadores', async () => {
    const result = service.loadLeaderboard('SEMANAL', 'TODOS');
    const request = http.expectOne(r => r.url === '/api/ranking/top' &&
      r.params.get('periodo') === 'SEMANAL' && r.params.get('modo') === 'TODOS');
    expect(service.cargando()).toBe(true);
    request.flush(empty);
    expect(await result).toEqual(empty);
    expect(service.leaderboard()).toEqual(empty);
    expect(service.error()).toBeNull();
    expect(service.cargando()).toBe(false);
  });

  it('expone errores sin fabricar jugadores ni conservar datos previos', async () => {
    service.leaderboard.set(empty);
    const result = service.loadLeaderboard();
    http.expectOne('/api/ranking/top?periodo=SEMANAL&modo=TODOS&limit=10')
      .flush('error', { status: 500, statusText: 'Error' });
    expect(await result).toBeNull();
    expect(service.leaderboard()).toBeNull();
    expect(service.error()).toBeTruthy();
  });

  it('acepta una clasificación histórica estimada sin descartar jugadores', async () => {
    const result = service.loadLeaderboard('GLOBAL', 'TODOS');
    http.expectOne(r => r.url === '/api/ranking/top').flush({
      ...empty, periodo: 'GLOBAL', historicoEstimado: true,
    });
    expect((await result)?.historicoEstimado).toBe(true);
    expect(service.error()).toBeNull();
  });

  it('admite un nombre auténtico que coincida con el identificador', async () => {
    const result = service.loadLeaderboard();
    http.expectOne(r => r.url === '/api/ranking/top').flush({
      ...empty, totalJugadores: 1, topJugadores: [{
        posicion: 1, idUsuario: 'id-1', username: 'id-1',
        avatarUrl: '', avatarSet: 'set1', modoJuego: 'ROSCO',
        puntaje: 100, aciertos: 1, totalPreguntas: 1, fechaRegistro: '',
      }],
    });
    expect((await result)?.topJugadores[0].username).toBe('id-1');
    expect(service.error()).toBeNull();
  });

  it('no reemplaza el filtro más reciente con una respuesta anterior tardía', async () => {
    const first = service.loadLeaderboard('SEMANAL', 'TODOS');
    const firstRequest = http.expectOne(r => r.params.get('periodo') === 'SEMANAL');
    const second = service.loadLeaderboard('GLOBAL', 'ROSCO');
    const secondRequest = http.expectOne(r => r.params.get('periodo') === 'GLOBAL');
    secondRequest.flush({ ...empty, periodo: 'GLOBAL', modoJuego: 'ROSCO' });
    await second;
    firstRequest.flush(empty);
    await first;
    expect(service.leaderboard()?.periodo).toBe('GLOBAL');
    expect(service.activeModo()).toBe('ROSCO');
    expect(service.cargando()).toBe(false);
  });
});
