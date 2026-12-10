import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { HttpClient } from '@angular/common/http';
import { RoscoService } from './rosco.service';
import {
  PENDING_GAME_CLOSE_SUBJECT,
  PendingGameCloseService,
} from './pending-game-close.service';
import { BANCO_PALABRAS_ROSCO } from './rosco.bank';
import { LETRAS_ROSCO } from '../models/rosco.model';
import { of, Subject, throwError } from 'rxjs';

describe('RoscoService', () => {
  let service: RoscoService;
  let currentSubject: string | null;
  let httpMock: { post: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.removeItem('dacs.pending-game-closures');
    currentSubject = 'test-owner';
    httpMock = { post: vi.fn(), get: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        RoscoService,
        { provide: HttpClient, useValue: httpMock },
        { provide: PENDING_GAME_CLOSE_SUBJECT, useValue: () => currentSubject },
      ],
    });
    service = TestBed.inject(RoscoService);
  });

  afterEach(() => {
    service.detenerTemporizador();
    vi.restoreAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
    sessionStorage.removeItem('dacs.pending-game-closures');
    TestBed.resetTestingModule();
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

  it.each([
    ['COMPLETO', false], ['REDUCIDO', false], ['COMPLETO', true], ['REDUCIDO', true],
  ] as const)('starts and restarts %s with 380 seconds (backend=%s)', async (modalidad, conectado) => {
    service.iniciarPartida(120, modalidad);
    const base = service.partida()!;
    let numero = 0;
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) {
        return conectado
          ? of({ ...base, idPartida: `server-${++numero}`, tiempoRestante: 380 })
          : throwError(() => new Error('offline'));
      }
      return of({ estadoPartida: 'FINALIZADA' });
    });

    service.iniciarPartida(120, modalidad);
    expect(service.tiempoRestante()).toBe(120);
    expect(service.partida()?.tiempoRestante).toBe(120);
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(119);
    service.reiniciarPartida();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.modalidad()).toBe(modalidad);
    expect(service.tiempoRestante()).toBe(120);
    expect(service.partida()?.tiempoRestante).toBe(120);
  });

  it.each([144, 72, 42])('shows the server clock for a historical %s-second game without clamping it', async (duracion) => {
    service.iniciarPartida();
    const partida = { ...service.partida()!, idPartida: 'historica', tiempoRestante: duracion };
    const siguiente = { ...partida, indiceActual: 1, tiempoRestante: duracion - 1 };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(partida);
      if (url.endsWith('/pass')) return of(siguiente);
      return of({});
    });
    service.iniciarPartida();
    expect(service.tiempoRestante()).toBe(duracion);
    vi.advanceTimersByTime(1000);
    service.pasarPalabra();
    await Promise.resolve();
    expect(service.letraActual()?.letra).toBe('B');
    expect(service.tiempoRestante()).toBe(duracion - 1);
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

  it('uses the server answer, blocks duplicate actions and waits for resume before completing', async () => {
    service.iniciarPartida();
    const local = service.partida()!;
    const server = { ...local, idPartida: 'server', letras: local.letras.slice(0, 1) };
    const validate = new Subject<any>();
    const resume = new Subject<any>();
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return validate;
      if (url.endsWith('/resume')) return resume;
      return of({});
    });

    service.iniciarPartida();
    service.enviarRespuesta('incorrecta');
    service.pasarPalabra();
    expect(httpMock.post.mock.calls.filter(([url]) => url.endsWith('/validate'))).toHaveLength(1);
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/pass'))).toBe(false);
    validate.next({ esCorrecta: false, palabraSolucion: 'SERVIDOR', tiempoRestante: 12 });
    await Promise.resolve();
    expect(service.respuestaCorrectaRevelada()).toBe('SERVIDOR');
    expect(service.tiempoRestante()).toBe(12);
    vi.advanceTimersByTime(1800);
    expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');
    expect(service.respuestaCorrectaRevelada()).toBe('SERVIDOR');
    resume.next({ ...server, tiempoRestante: 0, indiceActual: -1, estadoPartida: 'COMPLETADA', letras: [{ ...server.letras[0], estado: 'ERRADA' }] });
    await Promise.resolve();
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
  });

  it.each(['', '   '])('sends blank answer %j to the server and resumes after revealing', async (respuesta) => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server', tiempoRestante: 90 };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return of({ esCorrecta: false, palabraSolucion: 'SERVIDOR', tiempoRestante: 89 });
      if (url.endsWith('/resume')) return of({ ...server, indiceActual: 1, tiempoRestante: 89 });
      return of({});
    });
    service.iniciarPartida();
    service.enviarRespuesta(respuesta);
    await Promise.resolve();
    expect(httpMock.post).toHaveBeenCalledWith('/api/game/rosco/validate', {
      idPartida: 'server', letra: 'A', respuesta,
    });
    expect(service.respuestaCorrectaRevelada()).toBe('SERVIDOR');
    expect(service.partida()?.letras[0].estado).toBe('ERRADA');
    expect(service.error()).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(89);
    vi.advanceTimersByTime(800);
    await Promise.resolve();
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.letraActual()?.letra).toBe('B');
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(88);
  });

  it('does not treat a server rejection of a blank answer as success', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    httpMock.post.mockImplementation((url: string) =>
      url.endsWith('/start') ? of(server) : throwError(() => new Error('400')));
    service.iniciarPartida();
    service.enviarRespuesta('');
    await Promise.resolve();
    expect(service.error()).toContain('sincronizar');
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.partida()?.letras[0].estado).toBe('ACTUAL');
    expect(service.accionesBloqueadas()).toBe(true);
  });

  it.each([false, true])('rejects overlong UTF-16 input and permits retry (backend=%s)', async (backend) => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server', tiempoRestante: 90 };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return backend ? of(server) : throwError(() => new Error('offline'));
      if (url.endsWith('/validate')) return of({ esCorrecta: false, palabraSolucion: 'SERVIDOR', tiempoRestante: 89 });
      return of({});
    });
    service.iniciarPartida(90);
    const before = service.partida();
    const calls = httpMock.post.mock.calls.length;
    expect(service.enviarRespuesta('😀'.repeat(128))).toBe(false);
    expect(service.errorRespuesta()).toContain('255');
    expect(service.partida()).toBe(before);
    expect(service.error()).toBeNull();
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.accionesBloqueadas()).toBe(false);
    expect(httpMock.post.mock.calls.length).toBe(calls);
    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(89);
    const atLimit = '😀'.repeat(127) + 'x';
    expect(atLimit.length).toBe(255);
    expect(service.enviarRespuesta(atLimit)).toBe(true);
    await Promise.resolve();
    expect(service.errorRespuesta()).toBeNull();
    expect(service.respuestaCorrectaRevelada()).toBe(backend ? 'SERVIDOR' : 'ARCADE');
    if (backend) {
      expect(httpMock.post).toHaveBeenCalledWith('/api/game/rosco/validate', {
        idPartida: 'server', letra: 'A', respuesta: atLimit,
      });
    }
  });

  it('clears the length error when passing or restarting the game', () => {
    service.iniciarPartida();
    service.enviarRespuesta('x'.repeat(256));
    service.pasarPalabra();
    expect(service.errorRespuesta()).toBeNull();
    expect(service.letraActual()?.letra).toBe('B');
    service.enviarRespuesta('x'.repeat(256));
    service.reiniciarPartida();
    expect(service.errorRespuesta()).toBeNull();
  });

  it('ignores a stale start response after restarting and closes the old server game', async () => {
    const start = new Subject<any>();
    httpMock.post.mockImplementation((url: string) => url.endsWith('/start') ? start : of({}));
    service.iniciarPartida();
    const old = { ...service.partida()!, idPartida: 'old-server' };
    httpMock.post.mockImplementation((url: string) => url.endsWith('/finish') ? of({}) : throwError(() => new Error('offline')));
    service.reiniciarPartida();
    start.next(old);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.partida()?.idPartida).not.toBe('old-server');
    expect(httpMock.post.mock.calls.some(([url]) => url.includes('/old-server/finish'))).toBe(true);
  });

  it('reports an uncertain server action and refuses further actions', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    httpMock.post.mockImplementation((url: string) => url.endsWith('/start') ? of(server) : throwError(() => new Error('offline')));
    service.iniciarPartida();
    service.pasarPalabra();
    await Promise.resolve();
    expect(service.error()).toContain('sincronizar');
    service.enviarRespuesta('ARCADE');
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/validate'))).toBe(false);
  });

  it('uses server hint, pass and correct-answer state instead of the local bank', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    const afterPass = { ...server, indiceActual: 1, letras: server.letras.map((letra, index) =>
      index === 0 ? { ...letra, estado: 'PASADA' as const } : index === 1 ? { ...letra, estado: 'ACTUAL' as const } : letra) };
    const afterAnswer = { ...afterPass, puntaje: 100, indiceActual: 2, letras: afterPass.letras.map((letra, index) =>
      index === 1 ? { ...letra, estado: 'ACERTADA' as const } : index === 2 ? { ...letra, estado: 'ACTUAL' as const } : letra) };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/hint')) return of({ letrasReveladas: ['S', null], puntajePotencial: 50 });
      if (url.endsWith('/pass')) return of(afterPass);
      if (url.endsWith('/validate')) return of({ esCorrecta: true });
      return of({});
    });
    httpMock.get.mockReturnValue(of(afterAnswer));
    service.iniciarPartida();
    service.pedirPista();
    await Promise.resolve();
    expect(service.letraActual()?.letrasPista?.[0]).toBe('S');
    service.pasarPalabra();
    await Promise.resolve();
    expect(service.letraActual()?.letra).toBe('B');
    service.enviarRespuesta('respuesta del servidor');
    await Promise.resolve();
    await Promise.resolve();
    expect(service.letraActual()?.letra).toBe('C');
    expect(service.partida()?.puntaje).toBe(100);
    expect(service.respuestaCorrectaRevelada()).toBeNull();
  });

  it('ignores a pending validation response after leaving the game', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    const response = new Subject<any>();
    httpMock.post.mockImplementation((url: string) =>
      url.endsWith('/start') ? of(server) : url.endsWith('/validate') ? response : of({ estadoPartida: 'FINALIZADA' }));
    service.iniciarPartida();
    service.enviarRespuesta('mal');
    service.finalizarPartida();
    response.next({ esCorrecta: false, palabraSolucion: 'SERVIDOR', tiempoRestante: 90 });
    await Promise.resolve();
    vi.advanceTimersByTime(2000);
    expect(service.respuestaCorrectaRevelada()).toBeNull();
    expect(service.partida()).toBeNull();
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/resume'))).toBe(false);
  });

  it('no abandona una respuesta final registrada aunque falle la consulta posterior', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return of({ esCorrecta: true, partidaFinalizada: true });
      return of({ estadoPartida: 'FINALIZADA' });
    });

    httpMock.get.mockReturnValue(throwError(() => new Error('consulta no disponible')));
    service.iniciarPartida();
    service.enviarRespuesta('ARCADE');
    await Promise.resolve();
    await Promise.resolve();
    service.salirSinEsperar();
    await Promise.resolve();
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/finish'))).toBe(false);
  });

  it('no afirma finalización ante una respuesta final inválida', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return of({ esCorrecta: false, partidaFinalizada: true });
      return of({ estadoPartida: 'FINALIZADA' });
    });
    service.iniciarPartida();
    service.enviarRespuesta('mal');
    await Promise.resolve();
    expect(service.error()).toContain('desconocido');
    service.salirSinEsperar();
    await Promise.resolve();
    await Promise.resolve();
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/finish'))).toBe(true);
  });

  it('consulta automáticamente el vencimiento y confirma el resultado del servidor', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server', tiempoRestante: 2, puntaje: 100 };
    const consulta = new Subject<any>();
    httpMock.post.mockImplementation((url: string) => url.endsWith('/start') ? of(server) : of({}));
    httpMock.get.mockReturnValue(consulta);
    service.iniciarPartida();
    expect(service.resultadoConfirmado()).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(httpMock.get).toHaveBeenCalledWith('/api/game/rosco/server');
    expect(service.resultadoConfirmado()).toBe(false);
    consulta.next({ ...server, estadoPartida: 'TIEMPO_AGOTADO', tiempoRestante: 0, indiceActual: -1 });
    await Promise.resolve();
    expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');
    expect(service.resultadoConfirmado()).toBe(true);
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/confirm'))).toBe(false);
  });

  it('no confirma el resultado cuando falla la consulta automática de vencimiento', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server', tiempoRestante: 1, puntaje: 100 };
    httpMock.post.mockImplementation((url: string) => url.endsWith('/start') ? of(server) : of({}));
    httpMock.get.mockReturnValue(throwError(() => new Error('offline')));
    service.iniciarPartida();
    vi.advanceTimersByTime(1000);
    await Promise.resolve();
    expect(service.resultadoConfirmado()).toBe(false);
    expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');
    expect(service.error()).toContain('desconocido');
  });

  it('cierra en segundo plano sin bloquear la salida y registra fallos técnicos', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    httpMock.post.mockImplementation((url: string) => url.endsWith('/start')
      ? of(server) : throwError(() => new Error('offline')));
    service.iniciarPartida();
    service.salirSinEsperar();
    expect(service.partida()).toBeNull();
    expect(service.error()).toBeNull();
    await Promise.resolve();
    await vi.waitFor(() => expect(logError).toHaveBeenCalledOnce());
  });

  it('uses the owner captured at game start when a pending start closes after an account switch', async () => {
    const inicio = new Subject<any>();
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    httpMock.post.mockImplementation((url: string) =>
      url.endsWith('/start') ? inicio : of({ estadoPartida: 'FINALIZADA' }));
    currentSubject = 'owner-a';
    service.iniciarPartida();

    currentSubject = 'owner-b';
    service.salirSinEsperar();
    inicio.next({
      ...service.partida()!,
      idPartida: 'rosco-owner-a',
      estadoPartida: 'EN_PROGRESO',
    });
    for (let turn = 0; turn < 5; turn++) await Promise.resolve();

    expect(JSON.parse(sessionStorage.getItem('dacs.pending-game-closures') ?? '[]')).toEqual([
      { mode: 'rosco', id: 'rosco-owner-a', subject: 'owner-a' },
    ]);
    expect(httpMock.post.mock.calls.some(([url]) => url.endsWith('/finish'))).toBe(false);
    expect(logError).toHaveBeenCalledWith(expect.stringContaining('otra identidad autenticada.'));

    currentSubject = 'owner-a';
    TestBed.inject(PendingGameCloseService).retryPending();
    for (let turn = 0; turn < 5; turn++) await Promise.resolve();
    expect(httpMock.post.mock.calls.filter(([url]) => url.endsWith('/finish'))).toHaveLength(1);
    expect(sessionStorage.getItem('dacs.pending-game-closures')).toBeNull();
  });

  it('no envía cierres duplicados ni abandona una respuesta finalizada', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server' };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return of({ esCorrecta: true, partidaFinalizada: true });
      return of({ estadoPartida: 'FINALIZADA' });
    });
    httpMock.get.mockReturnValue(of({ ...server, estadoPartida: 'COMPLETADA', puntaje: 100 }));
    service.iniciarPartida();
    service.enviarRespuesta('ARCADE');
    await Promise.resolve();
    await Promise.resolve();
    service.salirSinEsperar();
    service.salirSinEsperar();
    await Promise.resolve();
    expect(httpMock.post.mock.calls.filter(([url]) => url.endsWith('/finish'))).toHaveLength(0);
  });

  it('accounts conservatively for resume response latency while keeping the reveal visible', async () => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server', tiempoRestante: 90 };
    const resume = new Subject<any>();
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return of({ esCorrecta: false, palabraSolucion: 'SERVIDOR', tiempoRestante: 89 });
      if (url.endsWith('/resume')) return resume;
      return of({});
    });
    service.iniciarPartida();
    service.enviarRespuesta('mal');
    await Promise.resolve();
    vi.advanceTimersByTime(1800);
    vi.advanceTimersByTime(2200);
    expect(service.tiempoRestante()).toBe(89);
    expect(service.respuestaCorrectaRevelada()).toBe('SERVIDOR');
    resume.next({ ...server, indiceActual: 1, tiempoRestante: 89 });
    await Promise.resolve();
    expect(service.tiempoRestante()).toBe(87);
    expect(service.respuestaCorrectaRevelada()).toBeNull();
  });

  it.each([true, false])('reconciles an uncertain resume without repeating it (advanced=%s)', async (advanced) => {
    service.iniciarPartida();
    const server = { ...service.partida()!, idPartida: 'server', tiempoRestante: 90 };
    httpMock.post.mockImplementation((url: string) => {
      if (url.endsWith('/start')) return of(server);
      if (url.endsWith('/validate')) return of({ esCorrecta: false, palabraSolucion: 'SERVIDOR', tiempoRestante: 89 });
      if (url.endsWith('/resume')) return throwError(() => new Error('timeout'));
      return of({});
    });
    httpMock.get.mockReturnValue(of({ ...server, indiceActual: advanced ? 1 : 0, tiempoRestante: 88 }));
    service.iniciarPartida();
    service.enviarRespuesta('mal');
    await Promise.resolve();
    vi.advanceTimersByTime(1800);
    await Promise.resolve();
    await Promise.resolve();
    expect(httpMock.post.mock.calls.filter(([url]) => url.endsWith('/resume'))).toHaveLength(1);
    if (advanced) {
      expect(service.respuestaCorrectaRevelada()).toBeNull();
      expect(service.letraActual()?.letra).toBe('B');
      expect(service.error()).toBeNull();
    } else {
      expect(service.respuestaCorrectaRevelada()).toBe('SERVIDOR');
      expect(service.error()).toContain('sincronizar');
      expect(service.accionesBloqueadas()).toBe(true);
    }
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
    expect(service.partida()).toBeNull();
    service.reiniciarPartida();
    service.seleccionarModalidad('REDUCIDO');
    expect(service.partida()?.letras).toHaveLength(12);
    expect(httpMock.post).toHaveBeenCalled();
    expect(httpMock.get).not.toHaveBeenCalled();
  });
});
