import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { RoscoService } from './rosco.service';
import { BANCO_PALABRAS_ROSCO } from './rosco.bank';
import { LETRAS_ROSCO } from '../models/rosco.model';

describe('RoscoService', () => {
  let service: RoscoService;
  let httpMock: { post: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    httpMock = { post: vi.fn(), get: vi.fn() };
    TestBed.configureTestingModule({
      providers: [RoscoService, { provide: HttpClient, useValue: httpMock }],
    });
    service = TestBed.inject(RoscoService);
  });

  afterEach(() => {
    service.detenerTemporizador();
    vi.restoreAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('creates a complete local game from the bank with the 24 canonical letters in order', () => {
    service.iniciarPartida();

    expect(service.partida()?.letras.map(({ letra }) => letra)).toEqual([...LETRAS_ROSCO]);
    expect(service.partida()?.letras).toHaveLength(24);
    expect(service.letraActual()?.letra).toBe('A');
    expect(service.letraActual()?.estado).toBe('ACTUAL');
    expect(service.partida()?.letras.slice(1).every(({ estado }) => estado === 'PENDIENTE')).toBe(true);
  });

  it('selects a random 12-letter subset for reduced mode and keeps canonical ordering', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    service.iniciarPartida(120, 'REDUCIDO');
    const firstSelection = service.partida()!.letras.map(({ letra }) => letra);
    expect(firstSelection).toHaveLength(12);
    expect(firstSelection).toEqual(LETRAS_ROSCO.filter((letra) => firstSelection.includes(letra)));
    random.mockReturnValue(0.99);
    service.iniciarPartida(120, 'REDUCIDO');
    const secondSelection = service.partida()!.letras.map(({ letra }) => letra);
    expect(secondSelection).toHaveLength(12);
    expect(secondSelection).toEqual(LETRAS_ROSCO.filter((letra) => secondSelection.includes(letra)));
    expect(secondSelection).not.toEqual(firstSelection);
  });

  it('has a real bank entry for each canonical letter with a matching initial or contains rule', () => {
    expect(Object.keys(BANCO_PALABRAS_ROSCO).sort()).toEqual([...LETRAS_ROSCO].sort());
    for (const letra of LETRAS_ROSCO) {
      const entrada = BANCO_PALABRAS_ROSCO[letra];
      expect(entrada.definicion.trim().length).toBeGreaterThan(10);
      expect(entrada.palabra.trim().length).toBeGreaterThan(1);
      const palabra = entrada.palabra.toLocaleUpperCase('es');
      if (entrada.prefijo === 'EMPIEZA_CON') {
        expect(palabra.startsWith(letra)).toBe(true);
      } else {
        expect(palabra.includes(letra)).toBe(true);
      }
    }
  });

  it('passes a word, reveals one hint, and scores correct answers using the reduced hint value', () => {
    service.iniciarPartida();
    service.pasarPalabra();
    expect(service.partida()?.letras[0].estado).toBe('PASADA');
    expect(service.letraActual()?.letra).toBe('B');

    service.pedirPista();
    expect(service.letraActual()?.letrasPista?.filter(Boolean)).toHaveLength(1);
    expect(service.letraActual()?.pistaUsada).toBe(true);
    expect(service.letraActual()?.puntosPotenciales).toBe(50);
    service.pedirPista();
    expect(service.letraActual()?.letrasPista?.filter(Boolean)).toHaveLength(1);

    service.enviarRespuesta(' bit ');
    expect(service.partida()?.letras[1].estado).toBe('ACERTADA');
    expect(service.partida()?.puntaje).toBe(50);
    expect(service.letraActual()?.letra).toBe('C');
    expect(httpMock.post).toHaveBeenCalled();
    expect(httpMock.get).not.toHaveBeenCalled();
  });

  it('reveals the correct answer after an incorrect response before advancing', () => {
    service.iniciarPartida();
    service.enviarRespuesta('incorrecta');

    expect(service.respuestaCorrectaRevelada()).toBe('ARCADE');
    expect(service.esperandoConfirmacion()).toBe(true);
    expect(service.partida()?.letras[0].estado).toBe('ERRADA');
    expect(service.letraActual()?.letra).toBe('A');

    service.pasarPalabra();
    service.enviarRespuesta('otra incorrecta');
    expect(service.letraActual()?.letra).toBe('A');

    vi.advanceTimersByTime(1800);
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.esperandoConfirmacion()).toBe(false);
    expect(service.letraActual()?.letra).toBe('B');
  });

  it('pauses the global timer during the incorrect-answer reveal', () => {
    service.iniciarPartida(3);
    service.enviarRespuesta('incorrecta');

    expect(service.tiempoRestante()).toBe(3);
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(3);
    expect(service.respuestaCorrectaRevelada()).toBe('ARCADE');

    vi.advanceTimersByTime(800);
    expect(service.tiempoRestante()).toBe(3);
    vi.advanceTimersByTime(1000);
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.letraActual()?.letra).toBe('B');
    expect(service.tiempoRestante()).toBe(2);

    vi.advanceTimersByTime(3000);
    expect(service.tiempoRestante()).toBe(0);
    expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');
  });

  it('normalizes accents and case while incorrect answers advance without points', () => {
    service.iniciarPartida();
    while (service.letraActual()?.letra !== 'N') service.pasarPalabra();

    service.enviarRespuesta('  nintendo  ');
    expect(service.partida()?.letras.find(({ letra }) => letra === 'N')?.estado).toBe('ACERTADA');
    expect(service.partida()?.puntaje).toBe(100);

    service.enviarRespuesta('no es la respuesta');
    vi.advanceTimersByTime(1800);
    expect(service.partida()?.letras.find(({ letra }) => letra === 'O')?.estado).toBe('ERRADA');
    expect(service.partida()?.puntaje).toBe(100);
    expect(service.letraActual()?.letra).toBe('P');
    expect(httpMock.post).toHaveBeenCalled();
    expect(httpMock.get).not.toHaveBeenCalled();
  });

  it.each([
    ['COMPLETO', 24],
    ['REDUCIDO', 12],
  ] as const)('completes all letters in %s mode and can restart in that mode', (modalidad, total) => {
    service.iniciarPartida(120, modalidad);
    for (let turn = 0; turn < total; turn++) {
      const letra = service.letraActual()!.letra;
      service.enviarRespuesta(BANCO_PALABRAS_ROSCO[letra].palabra);
    }
    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
    expect(service.partida()?.puntaje).toBe(total * 100);

    const partidaAnterior = service.partida()?.idPartida;
    service.reiniciarPartida();
    expect(service.modalidad()).toBe(modalidad);
    expect(service.partida()?.letras).toHaveLength(total);
    expect(service.partida()?.idPartida).not.toBe(partidaAnterior);
    expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');
  });

  it('decrements the timer, ends locally at zero, and ignores further actions', () => {
    service.iniciarPartida(2);
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(0);
    expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');

    service.pasarPalabra();
    service.enviarRespuesta(BANCO_PALABRAS_ROSCO['A'].palabra);
    expect(service.letraActual()).toBeNull();
    expect(service.partida()?.puntaje).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(service.tiempoRestante()).toBe(0);
    expect(httpMock.post).toHaveBeenCalled();
    expect(httpMock.get).not.toHaveBeenCalled();
  });

  it('finalizes and restarts locally without issuing any HTTP requests', () => {
    service.iniciarPartida();
    service.finalizarPartida();
    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
    service.reiniciarPartida();
    service.seleccionarModalidad('REDUCIDO');
    expect(service.partida()?.letras).toHaveLength(12);
    expect(httpMock.post).toHaveBeenCalled();
    expect(httpMock.get).not.toHaveBeenCalled();
  });
});
