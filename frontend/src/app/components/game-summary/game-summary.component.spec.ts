import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach } from 'vitest';
import { ComponentRef } from '@angular/core';
import { GameSummaryComponent } from './game-summary.component';
import { ResumenPartida } from '../../core/models/ranking.model';

describe('GameSummaryComponent', () => {
  let component: GameSummaryComponent;
  let componentRef: ComponentRef<GameSummaryComponent>;
  let fixture: ComponentFixture<GameSummaryComponent>;

  const mockResumen: ResumenPartida = {
    idPartida: 'game-123',
    modoJuego: 'TRIVIA',
    puntajeFinal: 1750,
    aciertos: 4,
    errores: 1,
    totalPreguntas: 5,
    tiempoSegundos: 14,
    precision: 80,
    rangoAlcanzado: 'LEGENDARIO',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GameSummaryComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(GameSummaryComponent);
    component = fixture.componentInstance;
    componentRef = fixture.componentRef;
    componentRef.setInput('resumen', mockResumen);
    componentRef.setInput('titulo', '¡TRIVIA COMPLETADA!');
    fixture.detectChanges();
  });

  it('debe crearse correctamente el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe renderizar el título, rango arcade y puntaje final', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const title = compiled.querySelector('[data-testid="game-over-title"]');
    expect(title?.textContent?.trim()).toBe('¡TRIVIA COMPLETADA!');

    const rangoBadge = compiled.querySelector('[data-testid="summary-rango-badge"]');
    expect(rangoBadge?.textContent).toContain('LEGENDARIO');
    expect(rangoBadge?.classList.contains('rango-legendario')).toBe(true);

    const score = compiled.querySelector('[data-testid="summary-final-score"]');
    expect(score?.textContent?.trim()).toBe('1750');
  });

  it('debe mostrar las 4 pills de estadísticas (aciertos, errores, precisión, tiempo)', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const aciertos = compiled.querySelector('[data-testid="stat-aciertos"]');
    const errores = compiled.querySelector('[data-testid="stat-errores"]');
    const precision = compiled.querySelector('[data-testid="stat-precision"]');
    const tiempo = compiled.querySelector('[data-testid="stat-tiempo"]');

    expect(aciertos?.textContent).toContain('4');
    expect(errores?.textContent).toContain('1');
    expect(precision?.textContent).toContain('80%');
    expect(tiempo?.textContent).toContain('14s');
  });

  it('debe emitir reiniciar al hacer clic en summary-replay-btn', () => {
    let emitido = false;
    component.reiniciar.subscribe(() => {
      emitido = true;
    });

    const compiled = fixture.nativeElement as HTMLElement;
    const replayBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="summary-replay-btn"]');
    expect(replayBtn).not.toBeNull();
    replayBtn?.click();

    expect(emitido).toBe(true);
  });

  it('debe emitir verRanking al hacer clic en summary-ranking-btn', () => {
    let emitido = false;
    component.verRanking.subscribe(() => {
      emitido = true;
    });

    const compiled = fixture.nativeElement as HTMLElement;
    const rankingBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="summary-ranking-btn"]');
    expect(rankingBtn).not.toBeNull();
    rankingBtn?.click();

    expect(emitido).toBe(true);
  });

  it('debe emitir irAlLobby al hacer clic en summary-lobby-btn', () => {
    let emitido = false;
    component.irAlLobby.subscribe(() => {
      emitido = true;
    });

    const compiled = fixture.nativeElement as HTMLElement;
    const lobbyBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="summary-lobby-btn"]');
    expect(lobbyBtn).not.toBeNull();
    lobbyBtn?.click();

    expect(emitido).toBe(true);
  });

  it('debe soportar botones retrocompatibles si se configuran legacy testids', () => {
    componentRef.setInput('legacyReplayTestId', 'reiniciar-trivia-btn');
    componentRef.setInput('legacyLobbyTestId', 'modal-volver-lobby-btn');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const legacyReplay = compiled.querySelector<HTMLButtonElement>('[data-testid="reiniciar-trivia-btn"]');
    const legacyLobby = compiled.querySelector<HTMLButtonElement>('[data-testid="modal-volver-lobby-btn"]');

    expect(legacyReplay).not.toBeNull();
    expect(legacyLobby).not.toBeNull();

    let replayEmitido = false;
    component.reiniciar.subscribe(() => {
      replayEmitido = true;
    });
    legacyReplay?.click();
    expect(replayEmitido).toBe(true);
  });
});
