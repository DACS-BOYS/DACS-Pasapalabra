import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { GameBankService } from './game-bank.service';

describe('GameBankService', () => {
  let service: GameBankService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [GameBankService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GameBankService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('carga bancos externos y ofrece una confirmación visible', async () => {
    const pending = service.regenerate();
    expect(service.isGenerating()).toBe(true);

    const request = httpTesting.expectOne(`${environment.apiUrl}/game/banks/regenerate`);
    expect(request.request.method).toBe('POST');
    request.flush({
      roscoSource: 'API',
      triviaSource: 'API',
      rosco: [{ letra: 'A', palabra: 'arbol', definicion: 'Planta.' }],
      trivia: [
        {
          idPregunta: 'API-1',
          categoria: 'CIENCIA',
          dificultad: 'FACIL',
          enunciado: 'Pregunta',
          opcionCorrecta: 'Correcta',
          distractores: ['Uno', 'Dos', 'Tres'],
        },
      ],
    });
    await pending;

    expect(service.roscoSource()).toBe('API');
    expect(service.triviaSource()).toBe('LOCAL');
    expect(service.roscoCount()).toBe(1);
    expect(service.triviaCount()).toBe(1);
    expect(service.generationSuccess()).toContain('Bancos actualizados');
    expect(service.generationError()).toBeNull();
  });

  it('usa el fallback local y muestra el error cuando falla la regeneración', async () => {
    const pending = service.regenerate();
    httpTesting
      .expectOne(`${environment.apiUrl}/game/banks/regenerate`)
      .flush({ message: 'Conector no disponible' }, { status: 503, statusText: 'Service Unavailable' });
    await pending;

    expect(service.roscoSource()).toBe('LOCAL');
    expect(service.triviaSource()).toBe('LOCAL');
    expect(service.roscoBank()).toEqual({});
    expect(service.triviaBank()).toEqual([]);
    expect(service.generationError()).toContain('No se pudo regenerar');
  });
});
