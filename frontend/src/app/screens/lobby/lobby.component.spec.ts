import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { LobbyComponent } from './lobby.component';
import { KeycloakService } from '../../core/services/keycloak.service';
import { UserService } from '../../core/services/user.service';
import { AvatarOption, AvatarSet, UserProfile } from '../../core/models/user.model';
import { GameBankService } from '../../core/services/game-bank.service';
import { RankingService } from '../../core/services/ranking.service';
import type { EntradaBancoRosco } from '../../core/services/rosco.bank';
import type { BancoItemTrivia } from '../../core/services/trivia.service';

describe('LobbyComponent', () => {
  let component: LobbyComponent;
  let fixture: ComponentFixture<LobbyComponent>;
  let currentUserSignal: WritableSignal<UserProfile | null>;
  let currentAvatarSetSignal: WritableSignal<AvatarSet>;

  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    hasRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
  };

  let userServiceMock: {
    currentUser: WritableSignal<UserProfile | null>;
    currentAvatarSet: WritableSignal<AvatarSet>;
    avatarError: WritableSignal<string | null>;
    avatarSaving: WritableSignal<boolean>;
    loadUserProfile: ReturnType<typeof vi.fn>;
    changeAvatarSet: ReturnType<typeof vi.fn>;
    getAvatarOptions: ReturnType<typeof vi.fn>;
  };
  let gameBankServiceMock: {
    roscoSource: WritableSignal<'API' | 'LOCAL'>;
    triviaSource: WritableSignal<'API' | 'LOCAL'>;
    isGenerating: WritableSignal<boolean>;
    generationError: WritableSignal<string | null>;
    generationSuccess: WritableSignal<string | null>;
    roscoCount: WritableSignal<number>;
    triviaCount: WritableSignal<number>;
    lastGeneratedAt: WritableSignal<Date | null>;
    loadCurrent: ReturnType<typeof vi.fn>;
    regenerate: ReturnType<typeof vi.fn>;
    roscoBank: WritableSignal<Readonly<Record<string, EntradaBancoRosco>>>;
    triviaBank: WritableSignal<readonly BancoItemTrivia[]>;
    roscoChanged: WritableSignal<number>;
    triviaChanged: WritableSignal<number>;
    bankWarning: WritableSignal<string | null>;
  };

  const mockAvatarOptions: AvatarOption[] = [
    { id: 'set1', label: 'Robots', description: 'Autómatas' },
    { id: 'set2', label: 'Monstruos', description: 'Monstruos' },
    { id: 'set3', label: 'Aliens', description: 'Aliens' },
    { id: 'set4', label: 'Gatitos', description: 'Gatitos' },
  ];

  beforeEach(async () => {
    currentUserSignal = signal<UserProfile | null>(null);
    currentAvatarSetSignal = signal<AvatarSet>('set1');

    keycloakServiceMock = {
      isLoggedIn: vi.fn().mockReturnValue(false),
      hasRole: vi.fn().mockReturnValue(false),
      login: vi.fn().mockResolvedValue(undefined),
    };

    userServiceMock = {
      currentUser: currentUserSignal,
      currentAvatarSet: currentAvatarSetSignal,
      avatarError: signal(null),
      avatarSaving: signal(false),
      loadUserProfile: vi.fn().mockResolvedValue(null),
      changeAvatarSet: vi.fn(),
      getAvatarOptions: vi.fn().mockReturnValue(mockAvatarOptions),
    };
    gameBankServiceMock = {
      roscoSource: signal<'API' | 'LOCAL'>('LOCAL'),
      triviaSource: signal<'API' | 'LOCAL'>('LOCAL'),
      isGenerating: signal(false),
      generationError: signal<string | null>(null),
      generationSuccess: signal<string | null>(null),
      roscoCount: signal(0),
      triviaCount: signal(0),
      lastGeneratedAt: signal<Date | null>(null),
      loadCurrent: vi.fn().mockResolvedValue(undefined),
      regenerate: vi.fn().mockResolvedValue(undefined),
      roscoBank: signal<Readonly<Record<string, EntradaBancoRosco>>>({}),
      triviaBank: signal<readonly BancoItemTrivia[]>([]),
      roscoChanged: signal(0),
      triviaChanged: signal(0),
      bankWarning: signal<string | null>(null),
    };

    await TestBed.configureTestingModule({
      imports: [LobbyComponent],
      providers: [
        provideRouter([]),
        { provide: KeycloakService, useValue: keycloakServiceMock },
        { provide: UserService, useValue: userServiceMock },
        { provide: GameBankService, useValue: gameBankServiceMock },
        { provide: RankingService, useValue: {
          leaderboard: signal(null),
          cargando: signal(false),
          error: signal(null),
          loadLeaderboard: vi.fn().mockResolvedValue(null),
        } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LobbyComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('debe crearse e invocar loadUserProfile en ngOnInit', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
    expect(userServiceMock.loadUserProfile).toHaveBeenCalled();
  });

  it('en estado no autenticado: debe mostrar el kiosk de arcade y permitir login', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(false);
    currentUserSignal.set(null);
    fixture.detectChanges();

    const kiosk = fixture.nativeElement.querySelector('[data-testid="kiosk-section"]');
    const dashboard = fixture.nativeElement.querySelector('[data-testid="dashboard-section"]');
    expect(kiosk).toBeTruthy();
    expect(dashboard).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="bank-generation-card"]')).toBeNull();

    const loginBtn = fixture.nativeElement.querySelector('[data-testid="kiosk-login-btn"]');
    expect(loginBtn).toBeTruthy();
    expect(loginBtn.textContent).toContain('INSERT COIN');

    loginBtn.click();
    expect(keycloakServiceMock.login).toHaveBeenCalled();
  });

  it('en estado autenticado: debe mostrar el perfil, avatar, estadísticas y selector de sets', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    const mockUser: UserProfile = {
      idUsuario: 'usr-arcade-1',
      username: 'franky_pixel',
      email: 'franky@arcade.bet',
      avatarUrl: 'https://robohash.dark-gaming.com/franky_pixel?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 14,
        partidasGanadas: 9,
        puntajeAcumulado: 1540,
        historicoEstimado: true,
        posicionRankingSemanal: 3,
        posicionRankingGlobal: 12,
      },
    };
    currentUserSignal.set(mockUser);
    fixture.detectChanges();

    const kiosk = fixture.nativeElement.querySelector('[data-testid="kiosk-section"]');
    const dashboard = fixture.nativeElement.querySelector('[data-testid="dashboard-section"]');
    expect(kiosk).toBeNull();
    expect(dashboard).toBeTruthy();

    const username = fixture.nativeElement.querySelector('[data-testid="profile-username"]');
    expect(username.textContent).toContain('franky_pixel');

    const email = fixture.nativeElement.querySelector('[data-testid="profile-email"]');
    expect(email.textContent).toContain('franky@arcade.bet');

    const avatarImg = fixture.nativeElement.querySelector(
      '[data-testid="profile-avatar-img"]',
    ) as HTMLImageElement;
    expect(avatarImg.src).toBe('https://robohash.dark-gaming.com/franky_pixel?set=set1');

    // Verificar estadísticas
    expect(
      fixture.nativeElement.querySelector('[data-testid="stat-partidas"]').textContent,
    ).toContain('14');
    expect(
      fixture.nativeElement.querySelector('[data-testid="stat-victorias"]').textContent,
    ).toContain('9');
    expect(
      fixture.nativeElement.querySelector('[data-testid="stat-winrate"]').textContent,
    ).toContain('64%');
    expect(
      fixture.nativeElement.querySelector('[data-testid="stat-puntos"]').textContent,
    ).toContain('1540');
    expect(fixture.nativeElement.querySelector('[data-testid="profile-estimate-notice"]').textContent)
      .toContain('estimadas');
    expect(
      fixture.nativeElement.querySelector('[data-testid="stat-ranking"]').textContent,
    ).toContain('#-');
  });

  it.each([404, 500])(
    'debe conservar los modos de juego y no mostrar un perfil ficticio si el backend responde %i',
    async (status) => {
      keycloakServiceMock.isLoggedIn.mockReturnValue(true);
      userServiceMock.loadUserProfile.mockRejectedValue(
        new HttpErrorResponse({
          status,
          statusText: status === 404 ? 'Not Found' : 'Internal Server Error',
        }),
      );

      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      const error = fixture.nativeElement.querySelector('[data-testid="profile-error"]');
      expect(error).toBeTruthy();
      expect(error.getAttribute('role')).toBe('alert');
      expect(error.textContent).toContain(
        status === 404 ? 'todavía no está registrado' : 'No se pudo cargar tu perfil',
      );
      expect(fixture.nativeElement.querySelector('[data-testid="play-rosco-btn"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('[data-testid="play-trivia-btn"]')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('[data-testid="stats-grid"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('[data-testid="profile-avatar-img"]')).toBeNull();
    },
  );

  it('debe mantener disponibles los modos de juego mientras carga el perfil autenticado', async () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    let finishProfileLoad!: () => void;
    userServiceMock.loadUserProfile.mockImplementation(
      () => new Promise<void>((resolve) => (finishProfileLoad = resolve)),
    );

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="profile-loading"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="play-rosco-btn"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="play-trivia-btn"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="stats-grid"]')).toBeNull();

    finishProfileLoad();
    await fixture.whenStable();
  });

  it('debe marcar el botón del set activo y llamar a changeAvatarSet al cambiar de set', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'usr-1',
      username: 'gamer',
      avatarUrl: 'https://robohash.dark-gaming.com/gamer?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 2,
        partidasGanadas: 1,
        puntajeAcumulado: 200,
      },
    });
    currentAvatarSetSignal.set('set1');
    fixture.detectChanges();

    const btnSet1 = fixture.nativeElement.querySelector('[data-testid="avatar-set-set1"]');
    const btnSet2 = fixture.nativeElement.querySelector('[data-testid="avatar-set-set2"]');

    expect(btnSet1.classList.contains('active-set')).toBe(true);
    expect(btnSet2.classList.contains('active-set')).toBe(false);

    btnSet2.click();
    expect(userServiceMock.changeAvatarSet).toHaveBeenCalledWith('set2');
  });

  it('debe mostrar y ocultar la vista previa de la partida de hoy', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'usr-1',
      username: 'gamer',
      avatarSet: 'set1',
      avatarUrl: 'https://robohash.dark-gaming.com/gamer?set=set1',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 0,
        partidasGanadas: 0,
        puntajeAcumulado: 0,
      },
    });
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector(
      '[data-testid="today-game-preview-toggle"]',
    ) as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="today-game-preview-content"]')).toBeNull();

    toggle.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="today-game-preview-content"]')).toBeTruthy();
    expect(component.roscoPreview()).toHaveLength(24);
    expect(component.triviaPreview().length).toBeGreaterThan(0);

    toggle.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="today-game-preview-content"]')).toBeNull();
  });

  it('debe mostrar estado y retroalimentación al generar nuevos bancos', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    keycloakServiceMock.hasRole.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'usr-1',
      username: 'gamer',
      avatarUrl: 'https://robohash.dark-gaming.com/gamer?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_ADMIN'],
      stats: {
        partidasJugadas: 0,
        partidasGanadas: 0,
        puntajeAcumulado: 0,
      },
    });
    fixture.detectChanges();

    const generateButton = fixture.nativeElement.querySelector(
      '[data-testid="generate-banks-btn"]',
    ) as HTMLButtonElement;
    expect(generateButton).toBeTruthy();
    generateButton.click();
    expect(gameBankServiceMock.regenerate).toHaveBeenCalled();

    gameBankServiceMock.isGenerating.set(true);
    fixture.detectChanges();
    expect(generateButton.disabled).toBe(true);
    expect(generateButton.textContent).toContain('GENERANDO');

    gameBankServiceMock.isGenerating.set(false);
    gameBankServiceMock.roscoSource.set('API');
    gameBankServiceMock.triviaSource.set('API');
    gameBankServiceMock.roscoCount.set(10);
    gameBankServiceMock.triviaCount.set(10);
    gameBankServiceMock.generationSuccess.set(
      'Bancos actualizados: 10 palabras de Rosco y 10 preguntas de Trivia.',
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="bank-generation-success"]')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('API externa');
  });

  it('debe ocultar la regeneración a usuarios autenticados sin ROLE_ADMIN', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'usr-1',
      username: 'gamer',
      avatarSet: 'set1',
      avatarUrl: '',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 0,
        partidasGanadas: 0,
        puntajeAcumulado: 0,
      },
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="bank-generation-card"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="generate-banks-btn"]')).toBeNull();
    expect(gameBankServiceMock.regenerate).not.toHaveBeenCalled();
  });

  it('debe renderizar los modos de juego y la tabla de high scores', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    currentUserSignal.set({
      idUsuario: 'usr-1',
      username: 'gamer',
      avatarUrl: 'https://robohash.dark-gaming.com/gamer?set=set1',
      avatarSet: 'set1',
      roles: ['ROLE_USER'],
      stats: {
        partidasJugadas: 0,
        partidasGanadas: 0,
        puntajeAcumulado: 0,
      },
    });
    fixture.detectChanges();

    const roscoCard = fixture.nativeElement.querySelector('[data-testid="mode-card-rosco"]');
    const triviaCard = fixture.nativeElement.querySelector('[data-testid="mode-card-trivia"]');
    const highScoresCard = fixture.nativeElement.querySelector('[data-testid="high-scores-card"]');

    expect(roscoCard).toBeTruthy();
    expect(triviaCard).toBeTruthy();
    expect(highScoresCard).toBeTruthy();

    const scoreItems = fixture.nativeElement.querySelectorAll('.high-score-item');
    expect(scoreItems.length).toBe(0);
    expect(fixture.nativeElement.querySelector('[data-testid="high-scores-empty"]')).toBeTruthy();
  });

  it('carga el ranking semanal y muestra solo los tres primeros resultados recibidos', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    const ranking = TestBed.inject(RankingService);
    const entry = (index: number) => ({
      posicion: index, idUsuario: `subject-${index}`, username: `Prueba${index}`,
      avatarUrl: '', avatarSet: 'set1', modoJuego: 'ROSCO' as const,
      puntaje: 100 - index, aciertos: 1, totalPreguntas: 1, fechaRegistro: '',
    });
    ranking.leaderboard.set({
      periodo: 'SEMANAL', modoJuego: 'TODOS', totalJugadores: 4,
      topJugadores: [1, 2, 3, 4].map(entry), posicionUsuarioActual: null,
    });
    fixture.detectChanges();
    expect(ranking.loadLeaderboard).toHaveBeenCalledWith('SEMANAL', 'TODOS');
    const items = fixture.nativeElement.querySelectorAll('.high-score-item');
    expect(items.length).toBe(3);
    expect(items[0].textContent).toContain('Prueba1');
    expect(fixture.nativeElement.textContent).not.toContain('Prueba4');
  });

  it('muestra errores de ranking aunque el perfil no esté disponible', () => {
    keycloakServiceMock.isLoggedIn.mockReturnValue(true);
    TestBed.inject(RankingService).error.set('Ranking no disponible');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="high-scores-error"]').textContent)
      .toContain('Ranking no disponible');
    expect(fixture.nativeElement.querySelectorAll('.high-score-item').length).toBe(0);
  });
});
