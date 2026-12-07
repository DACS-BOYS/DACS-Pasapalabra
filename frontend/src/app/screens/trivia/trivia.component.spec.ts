import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { Router } from '@angular/router';
import { TriviaComponent } from './trivia.component';
import { TriviaService, BANCO_PREGUNTAS_TRIVIA } from '../../core/services/trivia.service';
import { RankingService } from '../../core/services/ranking.service';
import { HttpClient } from '@angular/common/http';

describe('TriviaComponent', () => {
  let component: TriviaComponent;
  let fixture: ComponentFixture<TriviaComponent>;
  let triviaService: TriviaService;
  let routerMock: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.useFakeTimers();
    routerMock = {
      navigate: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [TriviaComponent],
      providers: [
        TriviaService,
        { provide: HttpClient, useValue: null },
        { provide: Router, useValue: routerMock },
        {
          provide: RankingService,
          useValue: {
            calcularRango: vi.fn((pts: number) =>
              pts >= 1500 ? 'LEGENDARIO' : pts >= 1000 ? 'MAESTRO' : pts >= 500 ? 'VETERANO' : 'NOVATO'
            ),
            calcularPrecision: vi.fn((a: number, t: number) =>
              t > 0 ? Math.round((a / t) * 1000) / 10 : 0
            ),
          },
        },
      ],
    }).compileComponents();

    triviaService = TestBed.inject(TriviaService);
    fixture = TestBed.createComponent(TriviaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    triviaService.detenerTemporizador();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('debe crearse correctamente el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe renderizar el encabezado con categoría, dificultad y contador de preguntas', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const catBadge = compiled.querySelector('[data-testid="categoria-badge"]');
    const difBadge = compiled.querySelector('[data-testid="dificultad-badge"]');
    const contador = compiled.querySelector('[data-testid="pregunta-contador"]');

    expect(catBadge).not.toBeNull();
    expect(difBadge).not.toBeNull();
    expect(contador).not.toBeNull();
    expect(contador?.textContent).toContain('PREGUNTA 1 DE 5');
  });

  it('debe mostrar el temporizador inicializado en 20s y barra de progreso', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const timerEl = compiled.querySelector('[data-testid="trivia-timer"]');
    const progressBar = compiled.querySelector('.timer-progress-bar');

    expect(timerEl).not.toBeNull();
    expect(timerEl?.textContent?.trim()).toBe('20');
    expect(progressBar).not.toBeNull();
  });

  it('debe mostrar el enunciado de la pregunta y 4 opciones interactivas con prefijos [A], [B], [C], [D]', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const enunciado = compiled.querySelector('[data-testid="pregunta-enunciado"]');
    expect(enunciado).not.toBeNull();
    expect(enunciado?.textContent?.trim().length).toBeGreaterThan(5);

    const opciones = compiled.querySelectorAll('.opcion-btn');
    expect(opciones.length).toBe(4);

    const prefijos = Array.from(opciones).map(
      (btn) => btn.querySelector('.opcion-letra-prefijo')?.textContent?.trim()
    );
    expect(prefijos).toEqual(['[A]', '[B]', '[C]', '[D]']);
  });

  it('debe procesar respuesta correcta, resaltar en verde y mostrar bonificación', () => {
    const preguntaActual = component.preguntaActual();
    expect(preguntaActual).not.toBeNull();

    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === preguntaActual?.idPregunta);
    expect(itemBanco).toBeDefined();
    const correcta = itemBanco!.opcionCorrecta;

    // Buscar el botón que tiene la respuesta correcta
    const compiled = fixture.nativeElement as HTMLElement;
    const opciones = Array.from(compiled.querySelectorAll('.opcion-btn')) as HTMLButtonElement[];
    const btnCorrecto = opciones.find((btn) => btn.textContent?.includes(correcta));
    expect(btnCorrecto).toBeDefined();

    // Simular clic
    btnCorrecto!.click();
    fixture.detectChanges();

    expect(component.seleccionBloqueada()).toBe(true);
    expect(btnCorrecto!.classList.contains('opcion-correcta')).toBe(true);

    const feedback = compiled.querySelector('[data-testid="trivia-feedback"]');
    expect(feedback).not.toBeNull();
    expect(feedback?.textContent).toContain('CORRECTA');
    expect(feedback?.textContent).toContain('VELOCIDAD');

    const siguienteBtn = compiled.querySelector('[data-testid="siguiente-pregunta-btn"]');
    expect(siguienteBtn).not.toBeNull();
  });

  it('debe procesar respuesta incorrecta, resaltar en rojo y revelar la correcta en verde', () => {
    const preguntaActual = component.preguntaActual();
    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === preguntaActual?.idPregunta);
    const correcta = itemBanco!.opcionCorrecta;
    const incorrecta = itemBanco!.distractores[0];

    const compiled = fixture.nativeElement as HTMLElement;
    const opciones = Array.from(compiled.querySelectorAll('.opcion-btn')) as HTMLButtonElement[];
    const btnIncorrecto = opciones.find((btn) => btn.textContent?.includes(incorrecta));
    const btnCorrecto = opciones.find((btn) => btn.textContent?.includes(correcta));

    expect(btnIncorrecto).toBeDefined();
    btnIncorrecto!.click();
    fixture.detectChanges();

    expect(component.seleccionBloqueada()).toBe(true);
    expect(btnIncorrecto!.classList.contains('opcion-incorrecta')).toBe(true);
    expect(btnCorrecto!.classList.contains('opcion-correcta')).toBe(true);

    const feedback = compiled.querySelector('[data-testid="trivia-feedback"]');
    expect(feedback).not.toBeNull();
    expect(feedback?.textContent).toContain('INCORRECTA');
  });

  it('al pulsar SIGUIENTE PREGUNTA debe avanzar a la siguiente pregunta', () => {
    const p1 = component.preguntaActual();
    const item1 = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === p1?.idPregunta);
    component.responder(item1!.opcionCorrecta);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const siguienteBtn = compiled.querySelector('[data-testid="siguiente-pregunta-btn"]') as HTMLButtonElement;
    siguienteBtn.click();
    fixture.detectChanges();

    expect(component.preguntaActual()?.numero).toBe(2);
    expect(component.tiempoRestante()).toBe(20);
    expect(component.seleccionBloqueada()).toBe(false);

    const contador = compiled.querySelector('[data-testid="pregunta-contador"]');
    expect(contador?.textContent).toContain('PREGUNTA 2 DE 5');
  });

  it('debe mostrar la pantalla de Game Over al completar todas las preguntas', () => {
    // Iniciar con 1 sola pregunta para probar fin de ronda
    triviaService.iniciarPartida('CIENCIA', 'FACIL', 1);
    fixture.detectChanges();

    const p1 = component.preguntaActual();
    const item1 = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === p1?.idPregunta);
    component.responder(item1!.opcionCorrecta);
    fixture.detectChanges();

    component.siguientePregunta();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const gameOverOverlay = compiled.querySelector('[data-testid="game-over-overlay"]');
    expect(gameOverOverlay).not.toBeNull();

    const title = compiled.querySelector('[data-testid="game-over-title"]');
    expect(title?.textContent).toContain('TRIVIA COMPLETADA');

    const scoreEl = compiled.querySelector('[data-testid="summary-final-score"]');
    expect(scoreEl?.textContent).toContain('PTS');

    const statsEl = compiled.querySelector('[data-testid="summary-stats"]');
    expect(statsEl).not.toBeNull();

    const reiniciarBtn = compiled.querySelector('[data-testid="summary-replay-btn"]');
    expect(reiniciarBtn).not.toBeNull();

    const lobbyBtn = compiled.querySelector('[data-testid="summary-lobby-btn"]');
    expect(lobbyBtn).not.toBeNull();
  });

  it('debe navegar al lobby al hacer clic en VOLVER AL LOBBY', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const volverBtn = compiled.querySelector('[data-testid="volver-lobby-btn"]') as HTMLButtonElement;
    expect(volverBtn).not.toBeNull();

    volverBtn.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/']);
  });
});
