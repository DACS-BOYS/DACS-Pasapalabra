import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TriviaService } from './trivia.service';
import {
  PENDING_GAME_CLOSE_SUBJECT,
  PendingGameCloseService,
} from './pending-game-close.service';

describe('Trivia persistida', () => {
  let service: TriviaService;
  let http: HttpTestingController;
  let currentSubject: string | null;
  const pregunta = {
    idPregunta: 'q1', numero: 1, totalPreguntas: 1, categoria: 'CIENCIA',
    dificultad: 'FACIL', enunciado: 'Pregunta', opciones: ['Sí', 'No'], tiempoLimite: 20,
  };
  const partida = {
    idPartida: 'partida-1', categoria: 'CIENCIA', dificultad: 'FACIL', puntaje: 0,
    preguntaActual: pregunta, estadoPartida: 'EN_PROGRESO', totalPreguntas: 1,
    preguntasAcertadas: 0, preguntasErradas: 0, preguntas: [pregunta],
  };

  beforeEach(() => {
    sessionStorage.removeItem('dacs.pending-game-closures');
    currentSubject = 'test-owner';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PENDING_GAME_CLOSE_SUBJECT, useValue: () => currentSubject },
      ],
    });
    service = TestBed.inject(TriviaService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    service.detenerTemporizador();
    http.verify();
    vi.useRealTimers();
    sessionStorage.removeItem('dacs.pending-game-closures');
    TestBed.resetTestingModule();
  });

  it('solo presenta puntaje y finalización confirmados por el servidor', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    expect(service.cargando()).toBe(true);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()?.idPregunta).toBe('q1'));
    service.responder('Sí');
    const request = http.expectOne('/api/game/trivia/responder');
    expect(request.request.body.idPartida).toBe('partida-1');
    expect(service.puntaje()).toBe(0);
    request.flush({ esCorrecta: true, opcionCorrecta: 'Sí', puntosBase: 100,
      bonificacionTiempo: 50, puntosTotalesPregunta: 150, nuevoPuntajeAcumulado: 150,
      siguientePregunta: null, partidaFinalizada: true });
    await vi.waitFor(() => expect(service.ultimoResultado()).not.toBeNull());
    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
    expect(service.mostrarResumen()).toBe(false);
    expect(service.puntaje()).toBe(150);
    service.avanzarSiguientePregunta();
    expect(service.mostrarResumen()).toBe(true);
    expect(http.match('/api/game/trivia/partida-1/siguiente')).toHaveLength(0);
    expect(http.match('/api/player/result')).toHaveLength(0);
  });

  it('salir después de la respuesta final no envía abandono', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    service.responder('Sí');
    http.expectOne('/api/game/trivia/responder').flush({ esCorrecta: true, opcionCorrecta: 'Sí',
      puntosBase: 100, bonificacionTiempo: 50, puntosTotalesPregunta: 150,
      nuevoPuntajeAcumulado: 150, siguientePregunta: null, partidaFinalizada: true });
    await vi.waitFor(() => expect(service.ultimoResultado()).not.toBeNull());
    service.salirSinEsperar();
    expect(http.match('/api/game/trivia/partida-1/finalizar')).toHaveLength(0);
  });

  it('muestra error y no fabrica resultados si falla la confirmación', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    service.responder('Sí');
    http.expectOne('/api/game/trivia/responder').flush('Error', { status: 500, statusText: 'Error' });
    await vi.waitFor(() => expect(service.error()).toBeTruthy());
    expect(service.puntaje()).toBe(0);
    expect(service.ultimoResultado()).toBeNull();
    service.avanzarSiguientePregunta();
    expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');
  });

  it('abandona sin bloquear la salida y registra en consola el fallo técnico del cierre', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.salirSinEsperar();
    expect(service.partida()).toBeNull();
    expect(service.error()).toBeNull();
    const cierre = http.expectOne('/api/game/trivia/partida-1/finalizar');
    cierre.flush('error', { status: 503, statusText: 'Error' });
    await vi.waitFor(() => expect(logError).toHaveBeenCalledOnce());
  });

  it('solicita un solo cierre aunque la salida se invoque más de una vez', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    service.salirSinEsperar();
    service.salirSinEsperar();
    http.expectOne('/api/game/trivia/partida-1/finalizar')
      .flush({ ...partida, estadoPartida: 'ABANDONADA', puntaje: 0 });
    expect(http.match('/api/game/trivia/partida-1/finalizar')).toHaveLength(0);
  });

  it('espera el inicio pendiente y finaliza en segundo plano sin reactivar la partida', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    const inicio = http.expectOne(r => r.url === '/api/game/trivia/start');
    service.salirSinEsperar();
    inicio.flush(partida);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    http.expectOne('/api/game/trivia/partida-1/finalizar').flush({ ...partida, estadoPartida: 'ABANDONADA' });
    expect(service.partida()).toBeNull();
    expect(service.preguntaActual()).toBeNull();
  });

  it('cierra una partida pendiente solo bajo el sub capturado al iniciar', async () => {
    currentSubject = 'owner-a';
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    const inicio = http.expectOne(r => r.url === '/api/game/trivia/start');
    service.salirSinEsperar();

    currentSubject = 'owner-b';
    inicio.flush(partida);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(JSON.parse(sessionStorage.getItem('dacs.pending-game-closures') ?? '[]')).toEqual([
      { mode: 'trivia', id: 'partida-1', subject: 'owner-a' },
    ]);
    expect(http.match('/api/game/trivia/partida-1/finalizar')).toHaveLength(0);

    currentSubject = 'owner-a';
    TestBed.inject(PendingGameCloseService).retryPending();
    http.expectOne('/api/game/trivia/partida-1/finalizar')
      .flush({ ...partida, estadoPartida: 'ABANDONADA' });
    await vi.waitFor(() => expect(sessionStorage.getItem('dacs.pending-game-closures')).toBeNull());
  });

  it('ignora la respuesta en vuelo al salir y no duplica el cierre', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    service.responder('Sí');
    const respuesta = http.expectOne('/api/game/trivia/responder');
    service.salirSinEsperar();
    expect(respuesta.cancelled).toBe(true);
    http.expectOne('/api/game/trivia/partida-1/finalizar').flush({ ...partida, estadoPartida: 'ABANDONADA' });
    await Promise.resolve();
    expect(service.partida()).toBeNull();
    expect(service.ultimoResultado()).toBeNull();
  });

  it('recupera un resultado final cuando se perdió la respuesta', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    service.responder('Sí');
    http.expectOne('/api/game/trivia/responder').flush('Error', { status: 503, statusText: 'Error' });
    await vi.waitFor(() => expect(service.error()).toContain('desconocido'));
    expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');
    service.reintentarConfirmacion();
    http.expectOne('/api/game/trivia/partida-1').flush({
      ...partida, estadoPartida: 'COMPLETADA', preguntaActual: null, puntaje: 150,
    });
    await vi.waitFor(() => expect(service.partida()?.estadoPartida).toBe('COMPLETADA'));
    expect(service.puntaje()).toBe(150);
    expect(service.mostrarResumen()).toBe(true);
  });

  it('reintenta la última respuesta si el servidor todavía no la procesó', async () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await vi.waitFor(() => expect(service.preguntaActual()).not.toBeNull());
    service.responder('Sí');
    http.expectOne('/api/game/trivia/responder').flush('Error', { status: 503, statusText: 'Error' });
    await vi.waitFor(() => expect(service.error()).toContain('desconocido'));
    service.reintentarConfirmacion();
    http.expectOne('/api/game/trivia/partida-1').flush(partida);
    await Promise.resolve();
    const reintento = http.expectOne('/api/game/trivia/responder');
    expect(reintento.request.body.opcionSeleccionada).toBe('Sí');
    expect(service.cargando()).toBe(true);
    reintento.flush({ esCorrecta: true, opcionCorrecta: 'Sí', puntosBase: 100,
      bonificacionTiempo: 50, puntosTotalesPregunta: 150, nuevoPuntajeAcumulado: 150,
      siguientePregunta: null, partidaFinalizada: true });
    await vi.waitFor(() => expect(service.partida()?.estadoPartida).toBe('COMPLETADA'));
    expect(service.puntaje()).toBe(150);
  });

  it('comunica el vencimiento final y queda completada sin pulsar siguiente', async () => {
    vi.useFakeTimers();
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    http.expectOne(r => r.url === '/api/game/trivia/start').flush(partida);
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(20_000);
    const request = http.expectOne('/api/game/trivia/responder');
    expect(request.request.body.opcionSeleccionada).toBe('');
    request.flush({ esCorrecta: false, opcionCorrecta: 'Sí', puntosBase: 0,
      bonificacionTiempo: 0, puntosTotalesPregunta: 0, nuevoPuntajeAcumulado: 0,
      siguientePregunta: null, partidaFinalizada: true });
    await Promise.resolve();
    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
    expect(http.match('/api/game/trivia/partida-1/siguiente')).toHaveLength(0);
  });

});
