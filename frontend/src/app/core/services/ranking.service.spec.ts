import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { signal, WritableSignal } from '@angular/core';
import { RankingService } from './ranking.service';
import { UserService } from './user.service';
import { UserProfile } from '../models/user.model';
import { RankingLeaderboard } from '../models/ranking.model';

describe('RankingService', () => {
  let service: RankingService;
  let httpTesting: HttpTestingController;
  let currentUserSignal: WritableSignal<UserProfile | null>;
  let currentAvatarSetSignal: WritableSignal<'set1' | 'set2' | 'set3' | 'set4'>;

  let userServiceMock: {
    currentUser: WritableSignal<UserProfile | null>;
    currentAvatarSet: WritableSignal<'set1' | 'set2' | 'set3' | 'set4'>;
    buildAvatarUrl: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    currentUserSignal = signal<UserProfile | null>(null);
    currentAvatarSetSignal = signal<'set1' | 'set2' | 'set3' | 'set4'>('set1');

    userServiceMock = {
      currentUser: currentUserSignal,
      currentAvatarSet: currentAvatarSetSignal,
      buildAvatarUrl: vi.fn((username: string, set: string) =>
        `https://robohash.dark-gaming.com/${username}?set=${set}`
      ),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        RankingService,
        { provide: UserService, useValue: userServiceMock },
      ],
    });

    service = TestBed.inject(RankingService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('debe crearse correctamente el servicio con valores iniciales', () => {
    expect(service).toBeTruthy();
    expect(service.activePeriodo()).toBe('SEMANAL');
    expect(service.activeModo()).toBe('TODOS');
    expect(service.leaderboard()).toBeNull();
    expect(service.cargando()).toBe(false);
  });

  describe('calcularRango', () => {
    it('debe categorizar correctamente según el puntaje', () => {
      expect(service.calcularRango(2000)).toBe('LEGENDARIO');
      expect(service.calcularRango(1500)).toBe('LEGENDARIO');
      expect(service.calcularRango(1499)).toBe('MAESTRO');
      expect(service.calcularRango(1000)).toBe('MAESTRO');
      expect(service.calcularRango(999)).toBe('VETERANO');
      expect(service.calcularRango(500)).toBe('VETERANO');
      expect(service.calcularRango(499)).toBe('NOVATO');
      expect(service.calcularRango(0)).toBe('NOVATO');
    });
  });

  describe('calcularPrecision', () => {
    it('debe calcular el porcentaje con 1 decimal de redondeo', () => {
      expect(service.calcularPrecision(4, 5)).toBe(80);
      expect(service.calcularPrecision(1, 3)).toBe(33.3);
      expect(service.calcularPrecision(2, 3)).toBe(66.7);
      expect(service.calcularPrecision(0, 0)).toBe(0);
      expect(service.calcularPrecision(5, 0)).toBe(0);
    });
  });

  describe('loadLeaderboard', () => {
    it('debe llamar al endpoint REST /api/ranking/top y actualizar signals si responde exitoso', async () => {
      const mockApiData: RankingLeaderboard = {
        periodo: 'GLOBAL',
        modoJuego: 'ROSCO',
        totalJugadores: 50,
        topJugadores: [
          {
            posicion: 1,
            idUsuario: 'usr-top',
            username: 'ChampionUser',
            avatarUrl: 'https://robohash.dark-gaming.com/champion?set=set1',
            avatarSet: 'set1',
            modoJuego: 'ROSCO',
            puntaje: 3000,
            aciertos: 25,
            totalPreguntas: 25,
            fechaRegistro: '2026-11-01T00:00:00Z',
          },
        ],
        posicionUsuarioActual: null,
      };

      const promise = service.loadLeaderboard('GLOBAL', 'ROSCO');

      const req = httpTesting.expectOne((r) =>
        r.url === '/api/ranking/top' &&
        r.params.get('periodo') === 'GLOBAL' &&
        r.params.get('modo') === 'ROSCO' &&
        r.params.get('limit') === '10'
      );
      expect(req.request.method).toBe('GET');
      req.flush(mockApiData);

      const result = await promise;
      expect(result).toEqual(mockApiData);
      expect(service.leaderboard()).toEqual(mockApiData);
      expect(service.activePeriodo()).toBe('GLOBAL');
      expect(service.activeModo()).toBe('ROSCO');
      expect(service.cargando()).toBe(false);
    });

    it('debe activar fallback arcade simulado cuando la API falla o responde error HTTP', async () => {
      const promise = service.loadLeaderboard('SEMANAL', 'TRIVIA');

      const req = httpTesting.expectOne((r) => r.url === '/api/ranking/top');
      req.flush('Error 500', { status: 500, statusText: 'Internal Server Error' });

      const result = await promise;
      expect(result).toBeTruthy();
      expect(result.periodo).toBe('SEMANAL');
      expect(result.modoJuego).toBe('TRIVIA');
      expect(result.topJugadores.length).toBe(10);
      expect(result.topJugadores[0].posicion).toBe(1);
      expect(result.topJugadores[0].username).toBe('AlexPixel');
      expect(result.topJugadores[0].avatarUrl).toContain('robohash.dark-gaming.com');
      expect(result.topJugadores.every((j) => j.modoJuego === 'TRIVIA')).toBe(true);
      expect(result.posicionUsuarioActual?.username).toBe('jugador1');
      expect(service.leaderboard()).toEqual(result);
      expect(service.cargando()).toBe(false);
    });

    it('debe usar el perfil del usuario actual logueado en la posición de fallback', async () => {
      currentUserSignal.set({
        idUsuario: 'usr-custom-123',
        username: 'RetroGamer99',
        avatarUrl: 'https://robohash.dark-gaming.com/RetroGamer99?set=set2',
        avatarSet: 'set2',
        roles: ['ROLE_USER'],
        stats: {
          partidasJugadas: 5,
          partidasGanadas: 3,
          puntajeAcumulado: 1200,
        },
      });
      currentAvatarSetSignal.set('set2');

      const promise = service.loadLeaderboard('SEMANAL', 'TODOS');
      const req = httpTesting.expectOne((r) => r.url === '/api/ranking/top');
      req.error(new ProgressEvent('Network error'));

      const result = await promise;
      expect(result.posicionUsuarioActual).toBeTruthy();
      expect(result.posicionUsuarioActual?.idUsuario).toBe('usr-custom-123');
      expect(result.posicionUsuarioActual?.username).toBe('RetroGamer99');
      expect(result.posicionUsuarioActual?.avatarSet).toBe('set2');
      expect(result.posicionUsuarioActual?.posicion).toBe(7);
    });
  });
});
