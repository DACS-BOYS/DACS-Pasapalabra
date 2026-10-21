import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { UserService } from './user.service';
import { KeycloakService } from './keycloak.service';
import { UserProfile } from '../models/user.model';

describe('UserService', () => {
  let service: UserService;
  let httpMock: HttpTestingController;
  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    getUserProfile: ReturnType<typeof vi.fn>;
    getUsername: ReturnType<typeof vi.fn>;
    getUserRoles: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    keycloakServiceMock = {
      isLoggedIn: vi.fn().mockReturnValue(true),
      getUserProfile: vi.fn().mockResolvedValue({
        id: 'user-uuid-123',
        username: 'franky',
        email: 'franky@arcade.bet',
      }),
      getUsername: vi.fn().mockReturnValue('franky'),
      getUserRoles: vi.fn().mockReturnValue(['ROLE_USER']),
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
    expect(fallbackUrl).toBe('https://robohash.dark-gaming.com/jugador?set=set1');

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

  it('debe cargar datos mock resilientes si el endpoint remoto devuelve error HTTP', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const profilePromise = service.loadUserProfile();

    // Permitir resolución de la promesa async de getUserProfile()
    await Promise.resolve();

    const req = httpMock.expectOne('/api/player/profile');
    expect(req.request.method).toBe('GET');
    req.flush('Error de servidor', { status: 500, statusText: 'Server Error' });

    const result = await profilePromise;

    expect(result).not.toBeNull();
    expect(result?.username).toBe('franky');
    expect(result?.email).toBe('franky@arcade.bet');
    expect(result?.avatarSet).toBe('set1');
    expect(result?.avatarUrl).toContain('https://robohash.dark-gaming.com/franky?set=set1');
    expect(result?.stats.partidasJugadas).toBe(14);
    expect(result?.stats.partidasGanadas).toBe(9);
    expect(result?.stats.puntajeAcumulado).toBe(1540);
    expect(service.currentUser()).toEqual(result);
  });

  it('debe cargar perfil desde el backend exitosamente si está disponible', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const mockBackendResponse: UserProfile = {
      idUsuario: 'remote-id-999',
      username: 'franky-pro',
      email: 'franky-pro@arcade.bet',
      avatarUrl: 'https://robohash.dark-gaming.com/franky-pro?set=set1',
      avatarSet: 'set1',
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

    await Promise.resolve();

    const req = httpMock.expectOne('/api/player/profile');
    expect(req.request.method).toBe('GET');
    req.flush(mockBackendResponse);

    const result = await profilePromise;

    expect(result).not.toBeNull();
    expect(result?.username).toBe('franky-pro');
    expect(result?.stats.puntajeAcumulado).toBe(4200);
    expect(service.currentUser()).toEqual(result);
  });

  it('debe cambiar de set de avatar y actualizar reactivamente el signal currentUser', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const profilePromise = service.loadUserProfile();
    await Promise.resolve();
    const req = httpMock.expectOne('/api/player/profile');
    req.flush({}, { status: 404, statusText: 'Not Found' });
    await profilePromise;

    expect(service.currentAvatarSet()).toBe('set1');
    expect(service.currentUser()?.avatarUrl).toContain('set=set1');

    service.changeAvatarSet('set3');

    expect(service.currentAvatarSet()).toBe('set3');
    expect(service.currentUser()?.avatarSet).toBe('set3');
    expect(service.currentUser()?.avatarUrl).toBe('https://robohash.dark-gaming.com/franky?set=set3');
  });
});
