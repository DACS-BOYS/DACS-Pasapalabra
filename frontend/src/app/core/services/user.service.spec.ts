import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { UserService } from './user.service';
import { KeycloakService } from './keycloak.service';
import { PlayerProfileResponse } from '../models/player-profile-response.model';

describe('UserService', () => {
  let service: UserService;
  let httpMock: HttpTestingController;
  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    keycloakServiceMock = {
      isLoggedIn: vi.fn().mockReturnValue(true),
    };

    TestBed.configureTestingModule({
      providers: [
        UserService,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: KeycloakService, useValue: keycloakServiceMock },
      ],
    });

    service = TestBed.inject(UserService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('debe crearse correctamente con valores iniciales', () => {
    expect(service).toBeTruthy();
    expect(service.currentUser()).toBeNull();
    expect(service.currentAvatarSet()).toBe('set1');
  });

  it('debe retornar las 4 opciones de avatares disponibles', () => {
    const options = service.getAvatarOptions();
    expect(options.length).toBe(4);
    expect(options.map((o) => o.id)).toEqual(['set1', 'set2', 'set3', 'set4']);
  });

  it('debe construir la URL procedural de RoboHash correctamente', () => {
    const url = service.buildAvatarUrl('gamer1', 'set2');
    expect(url).toBe('https://robohash.dark-gaming.com/gamer1?set=set2');
  });

  it('debe manejar entradas vacías o caracteres especiales al generar la URL de RoboHash de forma adversaria', () => {
    // Caso de entrada vacía: fallback seguro a 'jugador'
    const fallbackUrl = service.buildAvatarUrl('', 'set1');
    expect(fallbackUrl).toBe('');

    // Caso de caracteres especiales: URI encoding seguro
    const specialUrl = service.buildAvatarUrl('p@yer #1/pro?', 'set4');
    expect(specialUrl).toBe('https://robohash.dark-gaming.com/p%40yer%20%231%2Fpro%3F?set=set4');
  });

  it('debe retornar null y limpiar currentUser si el usuario no está autenticado', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(false);

    const profilePromise = service.loadUserProfile();
    const result = await profilePromise;

    expect(result).toBeNull();
    expect(service.currentUser()).toBeNull();
  });

  it('debe propagar 404 y no crear un perfil ficticio cuando las estadísticas no existen', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const profilePromise = service.loadUserProfile();
    const req = httpMock.expectOne('/api/player/profile');
    expect(req.request.method).toBe('GET');
    req.flush({ message: 'profile absent' }, { status: 404, statusText: 'Not Found' });

    await expect(profilePromise).rejects.toMatchObject({ status: 404 });
    expect(service.currentUser()).toBeNull();
  });

  it('debe cargar perfil desde el backend exitosamente si está disponible', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const mockBackendResponse: PlayerProfileResponse = {
      idUsuario: 'keycloak-subject-999',
      username: 'franky-pro',
      email: 'franky-pro@arcade.bet',
      roles: ['ROLE_USER', 'ROLE_ADMIN'],
      stats: {
        partidasJugadas: 30,
        partidasGanadas: 25,
        puntajeAcumulado: 4200,
        posicionRankingSemanal: 1,
        posicionRankingGlobal: 5,
      },
    };

    const profilePromise = service.loadUserProfile();
    const req = httpMock.expectOne('/api/player/profile');
    expect(req.request.method).toBe('GET');
    req.flush(mockBackendResponse);

    const result = await profilePromise;

    expect(result).not.toBeNull();
    expect(result?.idUsuario).toBe('keycloak-subject-999');
    expect(result?.username).toBe('franky-pro');
    expect(result?.roles).toEqual(['ROLE_USER', 'ROLE_ADMIN']);
    expect(result?.stats.puntajeAcumulado).toBe(4200);
    expect(result?.avatarUrl).toBe('https://robohash.dark-gaming.com/franky-pro?set=set1');
    expect(service.currentUser()).toEqual(result);
  });

  it('debe cambiar de set de avatar y actualizar reactivamente el signal currentUser', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const profilePromise = service.loadUserProfile();
    const req = httpMock.expectOne('/api/player/profile');
    req.flush({
      idUsuario: 'keycloak-subject-1',
      username: 'franky',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 14,
        partidasGanadas: 9,
        puntajeAcumulado: 1540,
      },
    } satisfies PlayerProfileResponse);
    await profilePromise;

    expect(service.currentAvatarSet()).toBe('set1');
    expect(service.currentUser()?.avatarUrl).toContain('set=set1');

    const cambio = service.changeAvatarSet('set3');
    const guardar = httpMock.expectOne('/api/player/avatar');
    expect(guardar.request.method).toBe('PUT');
    expect(guardar.request.body).toEqual({ avatarSet: 'set3' });
    guardar.flush({ username: 'franky', avatarSet: 'set3' });
    await cambio;

    expect(service.currentAvatarSet()).toBe('set3');
    expect(service.currentUser()?.avatarSet).toBe('set3');
    expect(service.currentUser()?.avatarUrl).toBe('https://robohash.dark-gaming.com/franky?set=set3');
  });

  it('conserva el avatar anterior si falla el guardado y carga la selección persistida', async () => {
    const carga = service.loadUserProfile();
    httpMock.expectOne('/api/player/profile').flush({
      idUsuario: 'a', username: 'actual', roles: [], avatarSet: 'set2',
      stats: { partidasJugadas: 0, partidasGanadas: 0, puntajeAcumulado: 0 },
    });
    await carga;
    expect(service.currentAvatarSet()).toBe('set2');
    const cambio = service.changeAvatarSet('set4');
    httpMock.expectOne('/api/player/avatar').flush('error', { status: 503, statusText: 'Error' });
    await cambio;
    expect(service.currentAvatarSet()).toBe('set2');
    expect(service.avatarError()).toBeTruthy();
  });

  it('debe propagar otros errores HTTP sin sustituirlos por datos de ejemplo', async () => {
    const profilePromise = service.loadUserProfile();
    const req = httpMock.expectOne('/api/player/profile');
    req.flush('upstream unavailable', { status: 502, statusText: 'Bad Gateway' });

    await expect(profilePromise).rejects.toMatchObject({ status: 502 });
    expect(service.currentUser()).toBeNull();
  });
});
