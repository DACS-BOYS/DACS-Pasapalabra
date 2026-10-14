import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakService } from '../services/keycloak.service';
import { roleGuard } from './role.guard';

describe('RoleGuard (3 Layers of Authorization)', () => {
  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    hasRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    createUrlTree: ReturnType<typeof vi.fn>;
    parseUrl: ReturnType<typeof vi.fn>;
  };

  const createDummyRouteSnapshot = (data: Record<string, unknown> = {}): ActivatedRouteSnapshot =>
    ({
      data,
    } as unknown as ActivatedRouteSnapshot);

  const createDummyStateSnapshot = (url: string = '/admin'): RouterStateSnapshot =>
    ({
      url,
    } as unknown as RouterStateSnapshot);

  beforeEach(() => {
    keycloakServiceMock = {
      isLoggedIn: vi.fn(),
      hasRole: vi.fn(),
      login: vi.fn().mockResolvedValue(undefined),
    };

    const mockUrlTree = { toString: () => '/unauthorized' } as unknown as UrlTree;
    routerMock = {
      createUrlTree: vi.fn().mockReturnValue(mockUrlTree),
      parseUrl: vi.fn().mockReturnValue(mockUrlTree),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: KeycloakService, useValue: keycloakServiceMock },
        { provide: Router, useValue: routerMock },
      ],
    });
  });

  it('debe redirigir a login de Keycloak y retornar false si no existe sesión activa', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(false);

    const route = createDummyRouteSnapshot({ roles: ['ROLE_ADMIN'] });
    const state = createDummyStateSnapshot('/admin');

    const result = await TestBed.runInInjectionContext(() => roleGuard(route, state));

    expect(result).toBe(false);
    expect(keycloakServiceMock.login).toHaveBeenCalledWith({
      redirectUri: expect.stringContaining('/admin'),
    });
  });

  it('debe permitir la navegación si el usuario está autenticado y la ruta no especifica roles', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const route = createDummyRouteSnapshot({});
    const state = createDummyStateSnapshot('/dashboard');

    const result = await TestBed.runInInjectionContext(() => roleGuard(route, state));

    expect(result).toBe(true);
    expect(keycloakServiceMock.hasRole).not.toHaveBeenCalled();
  });

  it('debe permitir la navegación si el usuario posee el rol requerido (ROLE_ADMIN)', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.hasRole.mockImplementation((role: string) => role === 'ROLE_ADMIN');

    const route = createDummyRouteSnapshot({ roles: ['ROLE_ADMIN'] });
    const state = createDummyStateSnapshot('/admin');

    const result = await TestBed.runInInjectionContext(() => roleGuard(route, state));

    expect(result).toBe(true);
    expect(keycloakServiceMock.hasRole).toHaveBeenCalledWith('ROLE_ADMIN');
  });

  it('Criterio Gherkin DG-40: Si un usuario posee únicamente "ROLE_USER" e intenta acceder a ruta restringida para "ROLE_ADMIN", el Router Guard bloquea redirigiendo a /unauthorized', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.hasRole.mockImplementation((role: string) => role === 'ROLE_USER');

    const route = createDummyRouteSnapshot({ roles: ['ROLE_ADMIN'] });
    const state = createDummyStateSnapshot('/admin');

    const result = await TestBed.runInInjectionContext(() => roleGuard(route, state));

    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/unauthorized']);
    expect(result).toBe(routerMock.createUrlTree.mock.results[0].value);
  });

  it('debe soportar la propiedad singular "role" en route.data', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.hasRole.mockReturnValue(true);

    const route = createDummyRouteSnapshot({ role: 'ROLE_USER' });
    const state = createDummyStateSnapshot('/game');

    const result = await TestBed.runInInjectionContext(() => roleGuard(route, state));

    expect(result).toBe(true);
    expect(keycloakServiceMock.hasRole).toHaveBeenCalledWith('ROLE_USER');
  });
});
