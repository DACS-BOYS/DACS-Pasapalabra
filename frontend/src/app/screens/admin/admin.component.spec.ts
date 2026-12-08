import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { signal, WritableSignal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminComponent } from './admin.component';
import { BankSource, GameBankService } from '../../core/services/game-bank.service';
import { environment } from '../../../environments/environment';
import { LETRAS_ROSCO } from '../../core/models/rosco.model';
import { BANCO_PALABRAS_ROSCO, EntradaBancoRosco } from '../../core/services/rosco.bank';
import { BANCO_PREGUNTAS_TRIVIA, BancoItemTrivia } from '../../core/services/trivia.service';

describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let httpMock: HttpTestingController;

  let gameBankServiceMock: {
    roscoSource: WritableSignal<BankSource>;
    triviaSource: WritableSignal<BankSource>;
    isGenerating: WritableSignal<boolean>;
    generationError: WritableSignal<string | null>;
    generationSuccess: WritableSignal<string | null>;
    roscoCount: WritableSignal<number>;
    triviaCount: WritableSignal<number>;
    lastGeneratedAt: WritableSignal<Date | null>;
    roscoChanged: WritableSignal<number>;
    triviaChanged: WritableSignal<number>;
    bankWarning: WritableSignal<string | null>;
    roscoBank: WritableSignal<Readonly<Record<string, EntradaBancoRosco>>>;
    triviaBank: WritableSignal<readonly BancoItemTrivia[]>;
    loadCurrent: ReturnType<typeof vi.fn>;
    regenerate: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    gameBankServiceMock = {
      roscoSource: signal<BankSource>('LOCAL'),
      triviaSource: signal<BankSource>('LOCAL'),
      isGenerating: signal(false),
      generationError: signal<string | null>(null),
      generationSuccess: signal<string | null>(null),
      roscoCount: signal(0),
      triviaCount: signal(0),
      lastGeneratedAt: signal<Date | null>(null),
      roscoChanged: signal(0),
      triviaChanged: signal(0),
      bankWarning: signal<string | null>(null),
      roscoBank: signal<Readonly<Record<string, EntradaBancoRosco>>>({}),
      triviaBank: signal<readonly BancoItemTrivia[]>([]),
      loadCurrent: vi.fn().mockResolvedValue(undefined),
      regenerate: vi.fn().mockResolvedValue(undefined),
    };

    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: GameBankService, useValue: gameBankServiceMock },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('debe cargar el estado de /api/admin/status y el banco actual en ngOnInit', async () => {
    fixture.detectChanges();
    expect(gameBankServiceMock.loadCurrent).toHaveBeenCalledTimes(1);

    const req = httpMock.expectOne(`${environment.apiUrl}/admin/status`);
    expect(req.request.method).toBe('GET');
    req.flush({
      status: 'ACTIVE',
      message: 'Acceso de administrador concedido',
      timestamp: '2026-12-08T12:00:00',
    });

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="admin-status-badge"]').textContent)
      .toContain('ACTIVE');
    expect(fixture.nativeElement.querySelector('[data-testid="admin-status-message"]').textContent)
      .toContain('Acceso de administrador concedido');
    expect(fixture.nativeElement.querySelector('[data-testid="admin-status-timestamp"]')).toBeTruthy();

    const backBtn = fixture.nativeElement.querySelector('[data-testid="back-to-lobby-btn"]') as HTMLAnchorElement;
    expect(backBtn).toBeTruthy();
    expect(backBtn.getAttribute('href')).toBe('/');
    expect(backBtn.textContent).toContain('VOLVER AL LOBBY');
  });

  it('debe mostrar un mensaje de error claro si falla la consulta de /api/admin/status', async () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(`${environment.apiUrl}/admin/status`);
    req.flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    await fixture.whenStable();
    fixture.detectChanges();

    const errorEl = fixture.nativeElement.querySelector('[data-testid="admin-status-error"]');
    expect(errorEl).toBeTruthy();
    expect(errorEl.getAttribute('role')).toBe('alert');
    expect(errorEl.textContent).toContain('No se pudo verificar el estado del panel de administración.');
  });

  it('debe permitir regenerar bancos, mostrar estado GENERANDO... deshabilitado y mensajes de éxito/error', async () => {
    fixture.detectChanges();
    const req = httpMock.expectOne(`${environment.apiUrl}/admin/status`);
    req.flush({
      status: 'ACTIVE',
      message: 'Acceso de administrador concedido',
      timestamp: '2026-12-08T12:00:00',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('[data-testid="bank-generation-card"]');
    const generateBtn = fixture.nativeElement.querySelector(
      '[data-testid="generate-banks-btn"]'
    ) as HTMLButtonElement;
    expect(card).toBeTruthy();
    expect(generateBtn).toBeTruthy();
    expect(generateBtn.disabled).toBe(false);
    expect(generateBtn.textContent).toContain('GENERAR NUEVAS PARTIDAS');

    generateBtn.click();
    expect(gameBankServiceMock.regenerate).toHaveBeenCalledTimes(1);

    gameBankServiceMock.isGenerating.set(true);
    fixture.detectChanges();
    expect(generateBtn.disabled).toBe(true);
    expect(generateBtn.getAttribute('aria-busy')).toBe('true');
    expect(generateBtn.textContent).toContain('GENERANDO...');

    gameBankServiceMock.isGenerating.set(false);
    gameBankServiceMock.roscoSource.set('API');
    gameBankServiceMock.triviaSource.set('API');
    gameBankServiceMock.roscoCount.set(24);
    gameBankServiceMock.triviaCount.set(10);
    gameBankServiceMock.roscoChanged.set(24);
    gameBankServiceMock.triviaChanged.set(10);
    gameBankServiceMock.lastGeneratedAt.set(new Date('2026-12-08T12:15:30'));
    gameBankServiceMock.generationSuccess.set(
      'Bancos actualizados: 24 palabras de Rosco y 10 preguntas de Trivia.'
    );
    gameBankServiceMock.bankWarning.set('Advertencia de prueba');
    fixture.detectChanges();

    expect(card.textContent).toContain('API externa');
    expect(fixture.nativeElement.querySelector('[data-testid="bank-count-status"]').textContent)
      .toContain('24 palabras · 10 preguntas');
    expect(fixture.nativeElement.querySelector('[data-testid="bank-generated-at"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[data-testid="bank-generation-success"]').textContent)
      .toContain('Bancos actualizados');
    expect(fixture.nativeElement.querySelector('[data-testid="bank-warning"]').textContent)
      .toContain('Advertencia de prueba');
    expect(fixture.nativeElement.querySelector('[data-testid="bank-change-status"]').textContent)
      .toContain('24 palabras');

    gameBankServiceMock.generationSuccess.set(null);
    gameBankServiceMock.generationError.set('Error al regenerar bancos');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="bank-generation-error"]').textContent)
      .toContain('Error al regenerar bancos');
  });

  it('debe mostrar today-game-preview y today-game-preview-content directamente sin desplegable en fallback y al actualizar gameBankService', async () => {
    fixture.detectChanges();
    const req = httpMock.expectOne(`${environment.apiUrl}/admin/status`);
    req.flush({
      status: 'ACTIVE',
      message: 'Acceso de administrador concedido',
      timestamp: '2026-12-08T12:00:00',
    });
    await fixture.whenStable();
    fixture.detectChanges();

    const preview = fixture.nativeElement.querySelector('[data-testid="today-game-preview"]');
    const content = fixture.nativeElement.querySelector('[data-testid="today-game-preview-content"]');
    const toggle = fixture.nativeElement.querySelector('[data-testid="today-game-preview-toggle"]');

    expect(preview).toBeTruthy();
    expect(content).toBeTruthy();
    expect(toggle).toBeNull();
    expect(content.textContent).toContain('ROSCO');
    expect(content.textContent).toContain('TRIVIA');

    expect(component.roscoPreview()).toHaveLength(24);
    expect(component.triviaPreview()).toHaveLength(BANCO_PREGUNTAS_TRIVIA.length);

    const roscoItems = fixture.nativeElement.querySelectorAll('[data-testid^="preview-rosco-"]');
    expect(roscoItems).toHaveLength(24);
    for (const letra of LETRAS_ROSCO) {
      expect(
        fixture.nativeElement.querySelector(`[data-testid="preview-rosco-${letra}"]`),
      ).toBeTruthy();
    }
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-rosco-A"]').textContent,
    ).toContain(BANCO_PALABRAS_ROSCO['A'].palabra);
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-rosco-Z"]').textContent,
    ).toContain(BANCO_PALABRAS_ROSCO['Z'].palabra);

    const triviaItems = fixture.nativeElement.querySelectorAll('[data-testid^="preview-trivia-"]');
    expect(triviaItems).toHaveLength(BANCO_PREGUNTAS_TRIVIA.length);
    expect(
      fixture.nativeElement.querySelector(
        `[data-testid="preview-trivia-${BANCO_PREGUNTAS_TRIVIA[0].idPregunta}"]`,
      ),
    ).toBeTruthy();

    gameBankServiceMock.roscoBank.set({
      A: {
        palabra: 'ASTRO',
        definicion: 'Cuerpo celeste con luz propia o reflejada.',
        prefijo: 'EMPIEZA_CON',
      },
    });
    gameBankServiceMock.triviaBank.set([
      {
        idPregunta: 'API-101',
        categoria: 'CIENCIA',
        dificultad: 'FACIL',
        enunciado: '¿Cuál es el planeta más cercano al Sol?',
        opcionCorrecta: 'Mercurio',
        distractores: ['Venus', 'Tierra', 'Marte'],
      },
      {
        idPregunta: 'API-102',
        categoria: 'CULTURA_GENERAL',
        dificultad: 'MEDIA',
        enunciado: '¿Quién pintó El Guernica?',
        opcionCorrecta: 'Pablo Picasso',
        distractores: ['Joan Miró', 'Salvador Dalí', 'Diego Velázquez'],
      },
    ]);
    fixture.detectChanges();

    expect(component.roscoPreview()).toHaveLength(24);
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-rosco-A"]').textContent,
    ).toContain('ASTRO');
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-rosco-Z"]').textContent,
    ).toContain(BANCO_PALABRAS_ROSCO['Z'].palabra);

    const updatedTriviaItems = fixture.nativeElement.querySelectorAll('[data-testid^="preview-trivia-"]');
    expect(updatedTriviaItems).toHaveLength(2);
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-trivia-API-101"]').textContent,
    ).toContain('Mercurio');
    expect(
      fixture.nativeElement.querySelector('[data-testid="preview-trivia-API-102"]').textContent,
    ).toContain('Pablo Picasso');
  });
});
