import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { RoscoService } from './rosco.service';
import { LETRAS_ROSCO } from '../models/rosco.model';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

describe('RoscoService', () => {
  let service: RoscoService;
  let httpMock: { post: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    vi.useFakeTimers();
    httpMock = {
      post: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
      get: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
    };
    TestBed.configureTestingModule({
      providers: [RoscoService, { provide: HttpClient, useValue: httpMock }],
    });
    service = TestBed.inject(RoscoService);
  });

  afterEach(() => {
    service.detenerTemporizador();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('debe crearse correctamente el servicio', () => {
    expect(service).toBeTruthy();
    expect(service.partida()).toBeNull();
    expect(service.tiempoRestante()).toBe(120);
    expect(service.letraActual()).toBeNull();
  });

  it('inicia con el BFF y valida enviando conPista; nunca conserva la solución recibida', () => {
    const partidaServidor = {
      idPartida: 'servidor-1',
      puntaje: 0,
      tiempoRestante: 120,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO' as const,
      letras: [{
        letra: 'A',
        estado: 'ACTUAL' as const,
        definicion: 'Definición remota',
        longitud: 6,
        letrasPista: [null, null, null, null, null, null],
        pistaUsada: true,
        puntosPotenciales: 50,
        palabra: 'SECRETA',
      }],
    };
    const partidaValidada = {
      ...partidaServidor,
      puntaje: 50,
      letras: [{ ...partidaServidor.letras[0], estado: 'ACERTADA' as const }],
      estadoPartida: 'COMPLETADA' as const,
    };
    httpMock.post.mockReturnValueOnce(of(partidaServidor));
    httpMock.post.mockReturnValueOnce(of({
      esCorrecta: true,
      puntosOtorgados: 50,
      nuevoPuntaje: 50,
      nuevoEstado: 'ACERTADA',
      partidaFinalizada: true,
    }));
    httpMock.get.mockReturnValueOnce(of(partidaValidada));

    service.iniciarPartida(120, 'REDUCIDO');
    expect(httpMock.post).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/game/rosco/start?modalidad=REDUCIDO'),
      {},
    );
    expect(service.partida()?.idPartida).toBe('servidor-1');
    expect(service.letraActual()).not.toHaveProperty('palabra');
    expect(service.letraActual()?.prefijo).toBe('EMPIEZA_CON');

    service.enviarRespuesta('remota');
    expect(httpMock.post).toHaveBeenNthCalledWith(2, expect.stringContaining('/game/rosco/validate'), {
      idPartida: 'servidor-1',
      letra: 'A',
      respuesta: 'remota',
      conPista: true,
    });
    expect(httpMock.get).toHaveBeenCalledWith(expect.stringContaining('/game/rosco/servidor-1'));
    expect(service.partida()?.puntaje).toBe(50);
    expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
    expect(service.letraActual()).not.toHaveProperty('palabra');
  });

  it('envía pasar, pista y finalización al BFF y reinicia con la modalidad seleccionada', () => {
    const partidaInicial = {
      idPartida: 'servidor-2',
      puntaje: 0,
      tiempoRestante: 120,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO' as const,
      letras: [
        { letra: 'A', estado: 'ACTUAL' as const, definicion: 'A', longitud: 4, prefijo: 'EMPIEZA_CON' as const },
        { letra: 'B', estado: 'PENDIENTE' as const, definicion: 'B', longitud: 3, prefijo: 'EMPIEZA_CON' as const },
      ],
    };
    const partidaTrasPasar = {
      ...partidaInicial,
      indiceActual: 1,
      letras: [
        { ...partidaInicial.letras[0], estado: 'PASADA' as const },
        { ...partidaInicial.letras[1], estado: 'ACTUAL' as const },
      ],
    };
    const partidaFinalizada = { ...partidaTrasPasar, estadoPartida: 'COMPLETADA' as const };
    httpMock.post
      .mockReturnValueOnce(of(partidaInicial))
      .mockReturnValueOnce(of(partidaTrasPasar))
      .mockReturnValueOnce(of({
        letraPista: 'B',
        posicion: 0,
        letrasReveladas: ['B', null, null],
        puntajePotencial: 50,
      }))
      .mockReturnValueOnce(of(partidaFinalizada))
      .mockReturnValueOnce(of({ ...partidaInicial, idPartida: 'servidor-3' }));

    service.iniciarPartida();
    service.pasarPalabra();
    expect(httpMock.post).toHaveBeenNthCalledWith(2, expect.stringContaining('/game/rosco/pass'), {
      idPartida: 'servidor-2',
      letra: 'A',
    });
    expect(service.letraActual()?.letra).toBe('B');

    service.pedirPista();
    expect(httpMock.post).toHaveBeenNthCalledWith(3, expect.stringContaining('/game/rosco/hint'), {
      idPartida: 'servidor-2',
      letra: 'B',
    });
    expect(service.casillasActuales()).toEqual(['B', '_', '_']);
    service.finalizarPartida();
    expect(httpMock.post).toHaveBeenNthCalledWith(4, expect.stringContaining('/servidor-2/finish'), {});
    expect(service.tiempoRestante()).toBe(120);

    service.seleccionarModalidad('REDUCIDO');
    expect(httpMock.post).toHaveBeenNthCalledWith(
      5,
      expect.stringContaining('/game/rosco/start?modalidad=REDUCIDO'),
      {},
    );
    expect(service.modalidad()).toBe('REDUCIDO');
    expect(service.partida()?.idPartida).toBe('servidor-3');
  });

  it('iniciarPartida debe inicializar la partida con 25 letras y la primera como ACTUAL', () => {
    service.iniciarPartida(120);
    expect(service.modoRespaldo()).toBe(true);

    const partida = service.partida();
    expect(partida).not.toBeNull();
    expect(partida?.letras.length).toBe(25);
    expect(partida?.indiceActual).toBe(0);
    expect(partida?.estadoPartida).toBe('EN_PROGRESO');
    expect(partida?.puntaje).toBe(0);
    expect(partida?.tiempoRestante).toBe(120);

    // Letras estándar de Pasapalabra
    const letrasExtraidas = partida!.letras.map((l) => l.letra);
    expect(letrasExtraidas).toEqual([...LETRAS_ROSCO]);

    // La letra A debe ser ACTUAL
    expect(partida!.letras[0].letra).toBe('A');
    expect(partida!.letras[0].estado).toBe('ACTUAL');
    expect(partida!.letras[0].longitud).toBeGreaterThan(0);
    expect(partida!.letras[0].definicion).toBeTruthy();

    // Las demás 24 letras deben ser PENDIENTE
    for (let i = 1; i < 25; i++) {
      expect(partida!.letras[i].estado).toBe('PENDIENTE');
    }

    // El computed letraActual debe devolver la letra A
    expect(service.letraActual()?.letra).toBe('A');
  });

  it('solo activa el banco local cuando el endpoint no está disponible, no ante errores de autenticación', () => {
    httpMock.post.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })));

    service.iniciarPartida();

    expect(service.partida()).toBeNull();
    expect(service.modoRespaldo()).toBe(false);
    expect(service.error()).toContain('No se pudo iniciar');
  });

  it('finaliza en el BFF al agotarse el temporizador y conserva TIEMPO_AGOTADO localmente', () => {
    const partidaServidor = {
      idPartida: 'servidor-tiempo',
      puntaje: 0,
      tiempoRestante: 1,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO' as const,
      letras: [{
        letra: 'A',
        estado: 'ACTUAL' as const,
        definicion: 'Definición',
        longitud: 1,
        prefijo: 'EMPIEZA_CON' as const,
      }],
    };
    httpMock.post
      .mockReturnValueOnce(of(partidaServidor))
      .mockReturnValueOnce(of({ ...partidaServidor, estadoPartida: 'COMPLETADA' as const }));

    service.iniciarPartida(1);
    vi.advanceTimersByTime(1000);

    expect(httpMock.post).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('/servidor-tiempo/finish'),
      {},
    );
    expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');
    expect(service.tiempoRestante()).toBe(0);
  });

  it('debe decrementar el temporizador cada segundo', () => {
    service.iniciarPartida(10);
    expect(service.tiempoRestante()).toBe(10);

    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(9);
    expect(service.partida()?.tiempoRestante).toBe(9);

    vi.advanceTimersByTime(3000);
    expect(service.tiempoRestante()).toBe(6);
    expect(service.partida()?.tiempoRestante).toBe(6);
  });

  it('debe detener el temporizador y marcar TIEMPO_AGOTADO cuando llega a 0', () => {
    service.iniciarPartida(2);
    expect(service.tiempoRestante()).toBe(2);

    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(1);

    vi.advanceTimersByTime(1000);
    expect(service.tiempoRestante()).toBe(0);
    expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');

    // Avanzar más tiempo no debería bajar a negativo
    vi.advanceTimersByTime(5000);
    expect(service.tiempoRestante()).toBe(0);
  });

  it('detenerTemporizador debe pausar la cuenta regresiva', () => {
    service.iniciarPartida(50);
    vi.advanceTimersByTime(2000);
    expect(service.tiempoRestante()).toBe(48);

    service.detenerTemporizador();
    vi.advanceTimersByTime(5000);
    expect(service.tiempoRestante()).toBe(48);
  });

  it('pasarPalabra debe marcar la letra actual como PASADA y avanzar a la siguiente letra pendiente', () => {
    service.iniciarPartida(120);
    expect(service.letraActual()?.letra).toBe('A');

    service.pasarPalabra();

    const partida = service.partida();
    expect(partida?.letras[0].estado).toBe('PASADA');
    expect(partida?.letras[1].estado).toBe('ACTUAL');
    expect(partida?.indiceActual).toBe(1);
    expect(service.letraActual()?.letra).toBe('B');
  });

  it('responder(true) debe marcar ACERTADA, sumar puntaje y avanzar', () => {
    service.iniciarPartida(120);

    service.responder(true);

    const partida = service.partida();
    expect(partida?.letras[0].estado).toBe('ACERTADA');
    expect(partida?.puntaje).toBe(100);
    expect(partida?.indiceActual).toBe(1);
    expect(service.letraActual()?.letra).toBe('B');
  });

  it('responder(false) debe marcar ERRADA, no sumar puntaje y avanzar', () => {
    service.iniciarPartida(120);

    service.responder(false);

    const partida = service.partida();
    expect(partida?.letras[0].estado).toBe('ERRADA');
    expect(partida?.puntaje).toBe(0);
    expect(partida?.indiceActual).toBe(1);
    expect(service.letraActual()?.letra).toBe('B');
  });

  it('ngOnDestroy debe detener el temporizador', () => {
    service.iniciarPartida(60);
    service.ngOnDestroy();

    vi.advanceTimersByTime(3000);
    expect(service.tiempoRestante()).toBe(60);
  });

  describe('Pruebas Adversariales de Estado y Robusted', () => {
    it('debe ignorar llamadas a pasarPalabra o responder cuando la partida no ha sido iniciada', () => {
      expect(service.partida()).toBeNull();

      expect(() => service.pasarPalabra()).not.toThrow();
      expect(() => service.responder(true)).not.toThrow();
      expect(() => service.responder(false)).not.toThrow();

      expect(service.partida()).toBeNull();
    });

    it('debe ignorar respuestas o pasar palabra cuando el tiempo se ha agotado', () => {
      service.iniciarPartida(1);
      vi.advanceTimersByTime(2000);
      expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');

      const estadoPrevio = service.partida();
      service.pasarPalabra();
      service.responder(true);

      expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');
      expect(service.partida()?.puntaje).toBe(estadoPrevio?.puntaje);
      expect(service.partida()?.indiceActual).toBe(estadoPrevio?.indiceActual);
    });

    it('debe completar la partida con COMPLETADA al responder las 25 letras', () => {
      service.iniciarPartida(120);

      // Responder 25 veces seguidas
      for (let i = 0; i < 25; i++) {
        service.responder(true);
      }

      const partida = service.partida();
      expect(partida?.estadoPartida).toBe('COMPLETADA');
      expect(partida?.puntaje).toBe(2500);

      // El temporizador debe haberse detenido
      vi.advanceTimersByTime(5000);
      expect(service.tiempoRestante()).toBe(120);
    });

    it('debe rotar circularmente (wrap-around) saltando letras ya acertadas/erradas y volviendo a las PASADAS', () => {
      service.iniciarPartida(120);

      // Pasar la letra A (queda en PASADA)
      service.pasarPalabra();
      expect(service.letraActual()?.letra).toBe('B');

      // Acertar las restantes 24 letras (de B a Z)
      for (let i = 1; i < 25; i++) {
        service.responder(true);
      }

      // Después de Z, debe volver cíclicamente a la letra A que estaba PASADA
      expect(service.letraActual()?.letra).toBe('A');
      expect(service.partida()?.estadoPartida).toBe('EN_PROGRESO');

      // Ahora acertamos la A
      service.responder(true);

      // Ahora no quedan letras pendientes ni pasadas -> COMPLETADA
      expect(service.partida()?.estadoPartida).toBe('COMPLETADA');
      expect(service.partida()?.puntaje).toBe(2500);
    });
  });

  describe('DG-27: Botones de Acción (enviarRespuesta, pedirPista, casillasActuales)', () => {
    it('enviarRespuesta con palabra correcta debe marcar ACERTADA, sumar 100 puntos y avanzar', () => {
      service.iniciarPartida(120);
      expect(service.letraActual()?.letra).toBe('A');

      // Palabra para A: ARCADE
      service.enviarRespuesta('arcade');

      const partida = service.partida();
      expect(partida?.letras[0].estado).toBe('ACERTADA');
      expect(partida?.puntaje).toBe(100);
      expect(partida?.indiceActual).toBe(1);
      expect(service.letraActual()?.letra).toBe('B');
    });

    it('enviarRespuesta debe normalizar acentos, tildes, mayúsculas y espacios (ej. DISEÑO / DISENO)', () => {
      service.iniciarPartida(120);

      // Avanzamos hasta la letra Ñ pasando las anteriores
      while (service.letraActual()?.letra !== 'Ñ') {
        service.pasarPalabra();
      }

      expect(service.letraActual()?.letra).toBe('Ñ');
      // La palabra es DISEÑO. Probamos enviando '  diseno  ' sin tilde ni mayúscula
      service.enviarRespuesta('  diseno  ');

      const partida = service.partida();
      const letraEne = partida?.letras.find((l) => l.letra === 'Ñ');
      expect(letraEne?.estado).toBe('ACERTADA');
      expect(partida?.puntaje).toBe(100);
    });

    it('enviarRespuesta con palabra errónea debe marcar ERRADA, no sumar puntos y avanzar', () => {
      service.iniciarPartida(120);

      service.enviarRespuesta('palabra_incorrecta');

      const partida = service.partida();
      expect(partida?.letras[0].estado).toBe('ERRADA');
      expect(partida?.puntaje).toBe(0);
      expect(partida?.indiceActual).toBe(1);
      expect(service.letraActual()?.letra).toBe('B');
    });

    it('pedirPista debe revelar un caracter en letrasPista, marcar pistaUsada y reducir puntosPotenciales a 50', () => {
      service.iniciarPartida(120);
      const actualInicial = service.letraActual();
      expect(actualInicial?.letra).toBe('A');
      expect(actualInicial?.pistaUsada).toBe(false);
      expect(actualInicial?.puntosPotenciales).toBe(100);

      // Casillas iniciales deben ser todas '_'
      expect(service.casillasActuales()).toEqual(['_', '_', '_', '_', '_', '_']);

      service.pedirPista();

      const actualConPista = service.letraActual();
      expect(actualConPista?.pistaUsada).toBe(true);
      expect(actualConPista?.puntosPotenciales).toBe(50);
      // Revela la primera letra ('A' de ARCADE)
      expect(actualConPista?.letrasPista?.[0]).toBe('A');
      expect(service.casillasActuales()[0]).toBe('A');
      expect(service.casillasActuales()[1]).toBe('_');
    });

    it('pedirPista no debe permitir pistas múltiples en el mismo turno ni reducir más los puntos', () => {
      service.iniciarPartida(120);

      service.pedirPista();
      expect(service.letraActual()?.puntosPotenciales).toBe(50);

      // Intentar pedir segunda pista
      service.pedirPista();
      expect(service.letraActual()?.puntosPotenciales).toBe(50);
      expect(service.letraActual()?.pistaUsada).toBe(true);
    });

    it('enviarRespuesta correcta tras haber pedido pista debe otorgar 50 puntos en lugar de 100', () => {
      service.iniciarPartida(120);

      service.pedirPista();
      service.enviarRespuesta('ARCADE');

      const partida = service.partida();
      expect(partida?.letras[0].estado).toBe('ACERTADA');
      expect(partida?.puntaje).toBe(50);
      expect(partida?.indiceActual).toBe(1);
    });

    it('debe ignorar enviarRespuesta y pedirPista si no hay partida o el estado no es EN_PROGRESO', () => {
      expect(service.partida()).toBeNull();
      expect(() => service.enviarRespuesta('test')).not.toThrow();
      expect(() => service.pedirPista()).not.toThrow();

      service.iniciarPartida(1);
      vi.advanceTimersByTime(2000);
      expect(service.partida()?.estadoPartida).toBe('TIEMPO_AGOTADO');

      const scoreAntes = service.partida()?.puntaje;
      service.pedirPista();
      service.enviarRespuesta('ARCADE');
      expect(service.partida()?.puntaje).toBe(scoreAntes);
    });
  });
});

