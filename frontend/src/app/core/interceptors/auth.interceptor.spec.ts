import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { KeycloakService } from '../services/keycloak.service';
import { authInterceptor } from './auth.interceptor';

describe('AuthInterceptor (HTTP Bearer Propagation to BFF)', () => {
  let httpClient: HttpClient;
  let httpTestingController: HttpTestingController;
  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    getToken: ReturnType<typeof vi.fn>;
  };

  const MOCK_TOKEN = 'mock-jwt-bearer-token-12345';

  beforeEach(() => {
    keycloakServiceMock = {
      isLoggedIn: vi.fn().mockReturnValue(true),
      getToken: vi.fn().mockResolvedValue(MOCK_TOKEN),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: KeycloakService, useValue: keycloakServiceMock },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('Criterio Gherkin DG-40: Cuando el usuario está autenticado y realiza petición a /api/*, inyecta Authorization: Bearer <token>', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.getToken.mockResolvedValue(MOCK_TOKEN);

    httpClient.get('/api/games/active').subscribe();

    // Permitir resolución de la promesa getToken()
    await Promise.resolve();

    const req = httpTestingController.expectOne('/api/games/active');
    expect(req.request.headers.has('Authorization')).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${MOCK_TOKEN}`);
    req.flush({ status: 'ok' });
  });

  it('debe inyectar Bearer token cuando la URL coincide con environment.apiUrl', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.getToken.mockResolvedValue(MOCK_TOKEN);

    const fullApiUrl = `${environment.apiUrl}/user/profile`;
    httpClient.get(fullApiUrl).subscribe();

    await Promise.resolve();

    const req = httpTestingController.expectOne(fullApiUrl);
    expect(req.request.headers.has('Authorization')).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${MOCK_TOKEN}`);
    req.flush({ username: 'testuser' });
  });

  it('no debe inyectar Bearer token si el usuario no cuenta con sesión activa', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(false);

    httpClient.get('/api/public/stats').subscribe();

    await Promise.resolve();

    const req = httpTestingController.expectOne('/api/public/stats');
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(keycloakServiceMock.getToken).not.toHaveBeenCalled();
    req.flush({});
  });

  it('no debe inyectar Bearer token para URLs externas o que no pertenecen a /api', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    httpClient.get('/assets/i18n/es.json').subscribe();

    await Promise.resolve();

    const req = httpTestingController.expectOne('/assets/i18n/es.json');
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(keycloakServiceMock.getToken).not.toHaveBeenCalled();
    req.flush({});
  });

  it('no debe sobreescribir la cabecera Authorization si ya viene configurada previamente', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    httpClient
      .get('/api/custom', {
        headers: { Authorization: 'Basic dXNlcjpwYXNz' },
      })
      .subscribe();

    await Promise.resolve();

    const req = httpTestingController.expectOne('/api/custom');
    expect(req.request.headers.get('Authorization')).toBe('Basic dXNlcjpwYXNz');
    expect(keycloakServiceMock.getToken).not.toHaveBeenCalled();
    req.flush({});
  });

  it('ADV-03: no debe filtrar Bearer token a dominios externos aunque contengan /api/ en el path (CWE-200)', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);

    const externalUrl = 'https://external-service.com/api/data';
    httpClient.get(externalUrl).subscribe();

    await Promise.resolve();

    const req = httpTestingController.expectOne(externalUrl);
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(keycloakServiceMock.getToken).not.toHaveBeenCalled();
    req.flush({});
  });

  it('debe inyectar Bearer token para rutas relativas con prefijo api/ sin barra inicial', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.getToken.mockResolvedValue(MOCK_TOKEN);

    httpClient.get('api/games/summary').subscribe();

    await Promise.resolve();

    const req = httpTestingController.expectOne('api/games/summary');
    expect(req.request.headers.has('Authorization')).toBe(true);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${MOCK_TOKEN}`);
    req.flush({ status: 'ok' });
  });
});
