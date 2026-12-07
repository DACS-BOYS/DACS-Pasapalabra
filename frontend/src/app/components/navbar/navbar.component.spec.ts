import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal, WritableSignal } from '@angular/core';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { NavbarComponent } from './navbar.component';
import { KeycloakService } from '../../core/services/keycloak.service';
import { UserService } from '../../core/services/user.service';
import { UserProfile } from '../../core/models/user.model';

describe('NavbarComponent', () => {
  let component: NavbarComponent;
  let fixture: ComponentFixture<NavbarComponent>;
  let currentUserSignal: WritableSignal<UserProfile | null>;
  let profileLoadStateSignal: WritableSignal<'idle' | 'loading' | 'loaded' | 'error'>;

  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    hasRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    getUsername: ReturnType<typeof vi.fn>;
  };

  let userServiceMock: {
    currentUser: WritableSignal<UserProfile | null>;
    profileLoadState: WritableSignal<'idle' | 'loading' | 'loaded' | 'error'>;
  };

  beforeEach(async () => {
    currentUserSignal = signal<UserProfile | null>(null);
    profileLoadStateSignal = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');

    keycloakServiceMock = {
      isLoggedIn: vi.fn().mockReturnValue(false),
      hasRole: vi.fn().mockReturnValue(false),
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      getUsername: vi.fn().mockReturnValue(''),
    };

    userServiceMock = {
      currentUser: currentUserSignal,
      profileLoadState: profileLoadStateSignal,
    };

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        { provide: KeycloakService, useValue: keycloakServiceMock },
        { provide: UserService, useValue: userServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('navega fuera del juego antes de cerrar sesión sin esperar su cierre en segundo plano', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'url', 'get').mockReturnValue('/trivia');
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await component.logout();
    expect(navegar).toHaveBeenCalledWith(['/']);
    expect(keycloakServiceMock.logout).toHaveBeenCalledOnce();
  });

  it('debe renderizar el ticker marquee naranja con el texto de temporada arcade', () => {
    const banner = fixture.nativeElement.querySelector('.marquee-wrapper');
    expect(banner).toBeTruthy();
    expect(banner.textContent).toContain('PASAPALABRA.BET - MODO ARCADE - TEMPORADA 2026');
  });

  it('debe renderizar el logo retro y badge de versión', () => {
    const brand = fixture.nativeElement.querySelector('.brand-title');
    const versionBadge = fixture.nativeElement.querySelector('.brand-version');
    expect(brand.textContent).toContain('PASAPALABRA');
    expect(brand.textContent).toContain('.BET');
    expect(versionBadge.textContent).toContain('v1.0');
  });

  it('debe renderizar el enlace RANKING con data-testid="navbar-ranking-link" dirigido a /ranking', () => {
    const rankingLink = fixture.nativeElement.querySelector('[data-testid="navbar-ranking-link"]');
    expect(rankingLink).toBeTruthy();
    expect(rankingLink.textContent).toContain('RANKING');
    expect(rankingLink.getAttribute('href')).toBe('/ranking');
  });

  it('en estado no autenticado: debe mostrar el botón Iniciar Sesión y llamar a login() al clickear', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(false);
    currentUserSignal.set(null);
    fixture.detectChanges();

    const loginBtn = fixture.nativeElement.querySelector('[data-testid="login-btn"]');
    expect(loginBtn).toBeTruthy();
    expect(loginBtn.textContent).toContain('INICIAR SESIÓN');

    const profileWidget = fixture.nativeElement.querySelector('[data-testid="user-session-bar"]');
    expect(profileWidget).toBeNull();

    loginBtn.click();
    expect(keycloakServiceMock.login).toHaveBeenCalled();
  });

  it('en estado autenticado: debe mostrar avatar, username, rol y botón de Cerrar Sesión', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'uuid-1',
      username: 'gamer_retro',
      email: 'gamer@retro.com',
      avatarUrl: 'https://robohash.dark-gaming.com/gamer_retro?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 10,
        partidasGanadas: 6,
        puntajeAcumulado: 800,
      },
    });
    fixture.detectChanges();

    const loginBtn = fixture.nativeElement.querySelector('[data-testid="login-btn"]');
    expect(loginBtn).toBeNull();

    const sessionBar = fixture.nativeElement.querySelector('[data-testid="user-session-bar"]');
    expect(sessionBar).toBeTruthy();

    const username = fixture.nativeElement.querySelector('[data-testid="navbar-username"]');
    expect(username.textContent).toContain('gamer_retro');

    const avatar = fixture.nativeElement.querySelector('[data-testid="navbar-avatar"]') as HTMLImageElement;
    expect(avatar.src).toBe('https://robohash.dark-gaming.com/gamer_retro?set=set1');

    const roleTag = fixture.nativeElement.querySelector('[data-testid="navbar-role"]');
    expect(roleTag.textContent).toContain('JUGADOR');

    const adminLink = fixture.nativeElement.querySelector('[data-testid="admin-link"]');
    expect(adminLink).toBeNull();

    const logoutBtn = fixture.nativeElement.querySelector('[data-testid="logout-btn"]');
    expect(logoutBtn).toBeTruthy();
    logoutBtn.click();
    expect(keycloakServiceMock.logout).toHaveBeenCalled();
  });

  it('no debe inventar nombre ni avatar si falla la carga del perfil', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    profileLoadStateSignal.set('error');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="navbar-username"]').textContent)
      .toContain('PERFIL NO DISPONIBLE');
    expect(fixture.nativeElement.querySelector('[data-testid="navbar-avatar"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="navbar-avatar-unavailable"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="logout-btn"]')).toBeTruthy();
  });

  it('al cerrar sesión: debe enviar explícitamente redirectUri terminando en /', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'uuid-1',
      username: 'gamer_retro',
      avatarUrl: 'https://robohash.dark-gaming.com/gamer_retro?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 10,
        partidasGanadas: 6,
        puntajeAcumulado: 800,
      },
    });
    fixture.detectChanges();

    const logoutBtn = fixture.nativeElement.querySelector('[data-testid="logout-btn"]');
    expect(logoutBtn).toBeTruthy();
    logoutBtn.click();

    expect(keycloakServiceMock.logout).toHaveBeenCalledTimes(1);
    const redirectUriArg = keycloakServiceMock.logout.mock.calls[0][0] as string;
    expect(redirectUriArg).toBeDefined();
    expect(redirectUriArg.endsWith('/')).toBe(true);
    expect(redirectUriArg).toBe(`${window.location.origin}/`);
  });

  it('en estado autenticado con rol ROLE_ADMIN: debe mostrar el enlace PANEL ADMIN', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'admin-uuid',
      username: 'arcade_master',
      avatarUrl: 'https://robohash.dark-gaming.com/arcade_master?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_ADMIN'],
      stats: {
        partidasJugadas: 50,
        partidasGanadas: 40,
        puntajeAcumulado: 9999,
      },
    });
    fixture.detectChanges();

    const adminLink = fixture.nativeElement.querySelector('[data-testid="admin-link"]');
    expect(adminLink).toBeTruthy();
    expect(adminLink.textContent).toContain('PANEL ADMIN');

    const roleTag = fixture.nativeElement.querySelector('[data-testid="navbar-role"]');
    expect(roleTag.textContent).toContain('ADMIN');
  });
});
