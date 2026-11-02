import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { signal, WritableSignal } from '@angular/core';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { LeaderboardComponent } from './leaderboard.component';
import { RankingService } from '../../core/services/ranking.service';
import {
  ModoJuegoRanking,
  PeriodoRanking,
  RankingLeaderboard,
} from '../../core/models/ranking.model';

describe('LeaderboardComponent', () => {
  let component: LeaderboardComponent;
  let fixture: ComponentFixture<LeaderboardComponent>;
  let routerMock: { navigate: ReturnType<typeof vi.fn> };

  let activePeriodoSignal: WritableSignal<PeriodoRanking>;
  let activeModoSignal: WritableSignal<ModoJuegoRanking>;
  let leaderboardSignal: WritableSignal<RankingLeaderboard | null>;
  let cargandoSignal: WritableSignal<boolean>;

  const mockLeaderboard: RankingLeaderboard = {
    periodo: 'SEMANAL',
    modoJuego: 'TODOS',
    totalJugadores: 100,
    topJugadores: [
      {
        posicion: 1,
        idUsuario: 'usr-1',
        username: 'AlexPixel',
        avatarUrl: 'https://robohash.dark-gaming.com/AlexPixel?set=set1',
        avatarSet: 'set1',
        modoJuego: 'ROSCO',
        puntaje: 2450,
        aciertos: 24,
        totalPreguntas: 25,
        fechaRegistro: '2026-11-02T10:00:00Z',
      },
      {
        posicion: 2,
        idUsuario: 'usr-2',
        username: 'CyberQueen',
        avatarUrl: 'https://robohash.dark-gaming.com/CyberQueen?set=set2',
        avatarSet: 'set2',
        modoJuego: 'TRIVIA',
        puntaje: 2200,
        aciertos: 22,
        totalPreguntas: 25,
        fechaRegistro: '2026-11-02T10:00:00Z',
      },
      {
        posicion: 3,
        idUsuario: 'usr-3',
        username: 'FrankyRetro',
        avatarUrl: 'https://robohash.dark-gaming.com/FrankyRetro?set=set3',
        avatarSet: 'set3',
        modoJuego: 'ROSCO',
        puntaje: 1980,
        aciertos: 20,
        totalPreguntas: 25,
        fechaRegistro: '2026-11-02T10:00:00Z',
      },
      {
        posicion: 4,
        idUsuario: 'usr-4',
        username: 'NeonGamer',
        avatarUrl: 'https://robohash.dark-gaming.com/NeonGamer?set=set4',
        avatarSet: 'set4',
        modoJuego: 'TRIVIA',
        puntaje: 1850,
        aciertos: 19,
        totalPreguntas: 20,
        fechaRegistro: '2026-11-02T10:00:00Z',
      },
    ],
    posicionUsuarioActual: {
      posicion: 7,
      idUsuario: 'usr-jugador1',
      username: 'jugador1',
      avatarUrl: 'https://robohash.dark-gaming.com/jugador1?set=set1',
      avatarSet: 'set1',
      modoJuego: 'ROSCO',
      puntaje: 1540,
      aciertos: 14,
      totalPreguntas: 18,
      fechaRegistro: '2026-11-02T10:00:00Z',
    },
  };

  let rankingServiceMock: {
    activePeriodo: WritableSignal<PeriodoRanking>;
    activeModo: WritableSignal<ModoJuegoRanking>;
    leaderboard: WritableSignal<RankingLeaderboard | null>;
    cargando: WritableSignal<boolean>;
    loadLeaderboard: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    activePeriodoSignal = signal<PeriodoRanking>('SEMANAL');
    activeModoSignal = signal<ModoJuegoRanking>('TODOS');
    leaderboardSignal = signal<RankingLeaderboard | null>(mockLeaderboard);
    cargandoSignal = signal<boolean>(false);

    rankingServiceMock = {
      activePeriodo: activePeriodoSignal,
      activeModo: activeModoSignal,
      leaderboard: leaderboardSignal,
      cargando: cargandoSignal,
      loadLeaderboard: vi.fn().mockImplementation((periodo?: PeriodoRanking, modo?: ModoJuegoRanking) => {
        if (periodo) activePeriodoSignal.set(periodo);
        if (modo) activeModoSignal.set(modo);
        return Promise.resolve(mockLeaderboard);
      }),
    };

    routerMock = {
      navigate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [LeaderboardComponent],
      providers: [
        { provide: RankingService, useValue: rankingServiceMock },
        { provide: Router, useValue: routerMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LeaderboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe crearse correctamente el componente y llamar a loadLeaderboard en ngOnInit', () => {
    expect(component).toBeTruthy();
    expect(rankingServiceMock.loadLeaderboard).toHaveBeenCalled();
  });

  it('debe renderizar el encabezado arcade, título y subtítulo de temporada', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const title = compiled.querySelector('.leaderboard-title');
    const subtitle = compiled.querySelector('.leaderboard-subtitle');

    expect(title?.textContent).toContain('TABLA DE POSICIONES ARCADE');
    expect(subtitle?.textContent).toContain('TEMPORADA 2026');
  });

  it('debe renderizar las pestañas de período y filtros de modalidad', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const tabSemanal = compiled.querySelector('[data-testid="tab-semanal"]');
    const tabGlobal = compiled.querySelector('[data-testid="tab-global"]');
    const filterTodos = compiled.querySelector('[data-testid="filter-todos"]');
    const filterRosco = compiled.querySelector('[data-testid="filter-rosco"]');
    const filterTrivia = compiled.querySelector('[data-testid="filter-trivia"]');

    expect(tabSemanal).not.toBeNull();
    expect(tabGlobal).not.toBeNull();
    expect(filterTodos).not.toBeNull();
    expect(filterRosco).not.toBeNull();
    expect(filterTrivia).not.toBeNull();

    expect(tabSemanal?.classList.contains('tab-active')).toBe(true);
    expect(filterTodos?.classList.contains('filter-active')).toBe(true);
  });

  it('debe actualizar el período al hacer clic en las pestañas', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const tabGlobal = compiled.querySelector<HTMLButtonElement>('[data-testid="tab-global"]');

    tabGlobal?.click();
    expect(rankingServiceMock.loadLeaderboard).toHaveBeenCalledWith('GLOBAL', 'TODOS');
  });

  it('debe actualizar el modo al hacer clic en los filtros', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const filterRosco = compiled.querySelector<HTMLButtonElement>('[data-testid="filter-rosco"]');

    filterRosco?.click();
    expect(rankingServiceMock.loadLeaderboard).toHaveBeenCalledWith('SEMANAL', 'ROSCO');
  });

  it('debe renderizar el podio Top 3 con Oro, Plata y Bronce', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const podium1 = compiled.querySelector('[data-testid="podium-1"]');
    const podium2 = compiled.querySelector('[data-testid="podium-2"]');
    const podium3 = compiled.querySelector('[data-testid="podium-3"]');

    expect(podium1).not.toBeNull();
    expect(podium2).not.toBeNull();
    expect(podium3).not.toBeNull();

    expect(podium1?.textContent).toContain('AlexPixel');
    expect(podium1?.textContent).toContain('2450');
    expect(podium2?.textContent).toContain('CyberQueen');
    expect(podium2?.textContent).toContain('2200');
    expect(podium3?.textContent).toContain('FrankyRetro');
    expect(podium3?.textContent).toContain('1980');
  });

  it('debe renderizar las filas del roster en la tabla de clasificación', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const rows = compiled.querySelectorAll('[data-testid="ranking-row"]');
    expect(rows.length).toBe(4);
    expect(rows[0].textContent).toContain('AlexPixel');
    expect(rows[3].textContent).toContain('NeonGamer');
  });

  it('debe renderizar la tarjeta de TU POSICIÓN con los datos del usuario', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const userRankCard = compiled.querySelector('[data-testid="current-user-rank"]');
    expect(userRankCard).not.toBeNull();
    expect(userRankCard?.textContent).toContain('jugador1');
    expect(userRankCard?.textContent).toContain('#7');
    expect(userRankCard?.textContent).toContain('1540');
  });

  it('debe navegar correctamente con los botones inferiores', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const playRoscoBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="play-rosco-btn"]');
    const playTriviaBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="play-trivia-btn"]');
    const backLobbyBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="back-lobby-btn"]');

    playRoscoBtn?.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/rosco']);

    playTriviaBtn?.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/trivia']);

    backLobbyBtn?.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/']);
  });
});
