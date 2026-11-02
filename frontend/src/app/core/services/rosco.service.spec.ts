import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { RoscoService } from './rosco.service';
import { LETRAS_ROSCO } from '../models/rosco.model';

describe('RoscoService', () => {
  let service: RoscoService;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [RoscoService],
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

  it('iniciarPartida debe inicializar la partida con 25 letras y la primera como ACTUAL', () => {
    service.iniciarPartida(120);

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

