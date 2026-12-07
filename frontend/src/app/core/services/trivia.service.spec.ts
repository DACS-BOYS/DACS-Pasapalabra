import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { TriviaService, BANCO_PREGUNTAS_TRIVIA } from './trivia.service';
import { HttpClient } from '@angular/common/http';

describe('TriviaService', () => {
  let service: TriviaService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [TriviaService, { provide: HttpClient, useValue: null }],
    });
    service = TestBed.inject(TriviaService);
  });

  afterEach(() => {
    service.detenerTemporizador();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('debe crearse correctamente el servicio con estado inicial', () => {
    expect(service).toBeTruthy();
    expect(service.partida()).toBeNull();
    expect(service.preguntaActual()).toBeNull();
    expect(service.tiempoRestante()).toBe(20);
    expect(service.puntaje()).toBe(0);
    expect(service.seleccionBloqueada()).toBe(false);
    expect(service.opcionSeleccionada()).toBeNull();
    expect(service.opcionCorrectaRevelada()).toBeNull();
  });

  it('iniciarPartida debe inicializar la ronda con preguntas barajadas y temporizador en 20s', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 3);

    const partida = service.partida();
    expect(partida).not.toBeNull();
    expect(partida?.totalPreguntas).toBe(3);
    expect(partida?.puntaje).toBe(0);
    expect(partida?.preguntasAcertadas).toBe(0);
    expect(partida?.preguntasErradas).toBe(0);
    expect(partida?.estadoPartida).toBe('EN_PROGRESO');

    const pregunta = service.preguntaActual();
    expect(pregunta).not.toBeNull();
    expect(pregunta?.numero).toBe(1);
    expect(pregunta?.totalPreguntas).toBe(3);
    expect(pregunta?.opciones.length).toBe(4);
    expect(pregunta?.tiempoLimite).toBe(20);
    expect(service.tiempoRestante()).toBe(20);
    expect(service.seleccionBloqueada()).toBe(false);
  });

  it('debe decrementar el temporizador cada segundo', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 2);
    expect(service.tiempoRestante()).toBe(20);

    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(19);

    vi.advanceTimersByTime(4000);
    expect(service.tiempoRestante()).toBe(15);
  });

  it('debe manejar el agotamiento de tiempo cuando llega a 0s', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 2);

    vi.advanceTimersByTime(20000);

    expect(service.tiempoRestante()).toBe(0);
    expect(service.seleccionBloqueada()).toBe(true);
    expect(service.opcionCorrectaRevelada()).toBeTruthy();
    expect(service.partida()?.preguntasErradas).toBe(1);
    expect(service.puntaje()).toBe(0);
    expect(service.ultimoResultado()?.esCorrecta).toBe(false);
  });

  it('responder debe sumar 100 pts base + tiempo * 5 si la opción es correcta', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 3);
    const pregunta = service.preguntaActual();
    expect(pregunta).not.toBeNull();

    // Obtener la respuesta correcta del banco para esta pregunta
    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === pregunta?.idPregunta);
    expect(itemBanco).toBeDefined();
    const correcta = itemBanco!.opcionCorrecta;

    // Avanzar 2 segundos (tiempo restante = 18s)
    vi.advanceTimersByTime(2000);
    expect(service.tiempoRestante()).toBe(18);

    const resultado = service.responder(correcta);

    expect(resultado).not.toBeNull();
    expect(resultado?.esCorrecta).toBe(true);
    expect(resultado?.puntosBase).toBe(100);
    expect(resultado?.bonificacionTiempo).toBe(18 * 5); // 90
    expect(resultado?.puntosTotalesPregunta).toBe(190);
    expect(resultado?.nuevoPuntajeAcumulado).toBe(190);

    expect(service.puntaje()).toBe(190);
    expect(service.partida()?.puntaje).toBe(190);
    expect(service.partida()?.preguntasAcertadas).toBe(1);
    expect(service.partida()?.preguntasErradas).toBe(0);
    expect(service.seleccionBloqueada()).toBe(true);
    expect(service.opcionSeleccionada()).toBe(correcta);
    expect(service.opcionCorrectaRevelada()).toBe(correcta);
  });

  it('responder debe sumar 0 pts si la opción es incorrecta y revelar la correcta', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 3);
    const pregunta = service.preguntaActual();
    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === pregunta?.idPregunta);
    const incorrecta = itemBanco!.distractores[0];

    vi.advanceTimersByTime(3000);

    const resultado = service.responder(incorrecta);

    expect(resultado).not.toBeNull();
    expect(resultado?.esCorrecta).toBe(false);
    expect(resultado?.puntosBase).toBe(0);
    expect(resultado?.bonificacionTiempo).toBe(0);
    expect(resultado?.puntosTotalesPregunta).toBe(0);
    expect(resultado?.nuevoPuntajeAcumulado).toBe(0);
    expect(resultado?.opcionCorrecta).toBe(itemBanco!.opcionCorrecta);

    expect(service.puntaje()).toBe(0);
    expect(service.partida()?.preguntasErradas).toBe(1);
    expect(service.partida()?.preguntasAcertadas).toBe(0);
    expect(service.seleccionBloqueada()).toBe(true);
    expect(service.opcionCorrectaRevelada()).toBe(itemBanco!.opcionCorrecta);
  });

  it('responder no debe hacer nada si la selección ya está bloqueada', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 3);
    const pregunta = service.preguntaActual();
    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === pregunta?.idPregunta);

    service.responder(itemBanco!.opcionCorrecta);
    const puntajePrevio = service.puntaje();

    // Segundo intento con otra opción
    const res2 = service.responder(itemBanco!.distractores[0]);
    expect(res2).toBeNull();
    expect(service.puntaje()).toBe(puntajePrevio);
  });

  it('avanzarSiguientePregunta debe pasar a la siguiente pregunta y reiniciar temporizador en 20s', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 2);
    const p1 = service.preguntaActual();
    const item1 = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === p1?.idPregunta);

    service.responder(item1!.opcionCorrecta);
    expect(service.seleccionBloqueada()).toBe(true);

    service.avanzarSiguientePregunta();

    const p2 = service.preguntaActual();
    expect(p2).not.toBeNull();
    expect(p2?.numero).toBe(2);
    expect(service.tiempoRestante()).toBe(20);
    expect(service.seleccionBloqueada()).toBe(false);
    expect(service.opcionSeleccionada()).toBeNull();
    expect(service.opcionCorrectaRevelada()).toBeNull();
  });

  it('avanzarSiguientePregunta en la última pregunta debe finalizar la partida con estado COMPLETADA', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 1);
    const p1 = service.preguntaActual();
    const item1 = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === p1?.idPregunta);

    service.responder(item1!.opcionCorrecta);
    service.avanzarSiguientePregunta();

    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
    expect(service.preguntaActual()).toBeNull();
  });

  it('reiniciarPartida debe reiniciar la ronda desde el principio', () => {
    service.iniciarPartida('CIENCIA', 'FACIL', 3);
    const p1 = service.preguntaActual();
    const item1 = BANCO_PREGUNTAS_TRIVIA.find((b) => b.idPregunta === p1?.idPregunta);
    service.responder(item1!.opcionCorrecta);

    service.reiniciarPartida();

    expect(service.puntaje()).toBe(0);
    expect(service.partida()?.preguntasAcertadas).toBe(0);
    expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');
    expect(service.preguntaActual()?.numero).toBe(1);
    expect(service.tiempoRestante()).toBe(20);
    expect(service.seleccionBloqueada()).toBe(false);
  });
});
