import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { Router } from '@angular/router';
import { RoscoComponent } from './rosco.component';
import { RoscoService } from '../../core/services/rosco.service';
import { LETRAS_ROSCO } from '../../core/models/rosco.model';
import { RankingService } from '../../core/services/ranking.service';
import { HttpClient } from '@angular/common/http';

describe('RoscoComponent', () => {
  let component: RoscoComponent;
  let fixture: ComponentFixture<RoscoComponent>;
  let roscoService: RoscoService;
  let httpMock: { post: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };
  let routerMock: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    vi.useFakeTimers();
    routerMock = {
      navigate: vi.fn(),
    };
    httpMock = { post: vi.fn(), get: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [RoscoComponent],
      providers: [
        RoscoService,
        { provide: HttpClient, useValue: httpMock },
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

    roscoService = TestBed.inject(RoscoService);
    fixture = TestBed.createComponent(RoscoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    roscoService.detenerTemporizador();
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('debe crearse correctamente el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe renderizar el tablero circular con exactamente 24 nodos de letras (.letra-nodo)', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const nodos = compiled.querySelectorAll('.letra-nodo');
    expect(nodos.length).toBe(24);

    // Verificar que cada una de las 24 letras tiene su selector data-testid correspondiente
    LETRAS_ROSCO.forEach((letra) => {
      const nodo = compiled.querySelector(`[data-testid="letra-nodo-${letra}"]`);
      expect(nodo).not.toBeNull();
      expect(nodo?.textContent).toContain(letra);
    });
  });

  it('debe destacar la primera letra (A) como activa con data-testid="letra-activa" y clase letra-actual', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const nodoA = compiled.querySelector('[data-testid="letra-nodo-A"]');
    expect(nodoA).not.toBeNull();
    expect(nodoA?.classList.contains('letra-actual')).toBe(true);

    const elementoActivo = compiled.querySelector('[data-testid="letra-activa"]');
    expect(elementoActivo).not.toBeNull();
    expect(elementoActivo?.textContent?.trim()).toBe('A');
  });

  it('debe mostrar el temporizador inicializado en 120s en data-testid="rosco-timer"', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const timerEl = compiled.querySelector('[data-testid="rosco-timer"]');
    expect(timerEl).not.toBeNull();
    expect(timerEl?.textContent?.trim()).toBe('120');
  });

  it('debe mostrar el indicador de letra actual y prefijo en data-testid="letra-indicador"', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const indicador = compiled.querySelector('[data-testid="letra-indicador"]');
    expect(indicador).not.toBeNull();
    expect(indicador?.textContent).toContain('A');
    expect(indicador?.textContent).toContain('EMPIEZA CON');
  });

  it('debe mostrar la definición textual en data-testid="definicion-texto"', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const definicion = compiled.querySelector('[data-testid="definicion-texto"]');
    expect(definicion).not.toBeNull();
    expect(definicion?.textContent?.trim().length).toBeGreaterThan(10);
    expect(definicion?.textContent).toContain('Coin-operated video game machine');
  });

  it('debe renderizar la longitud exacta de casillas pixel en data-testid="palabra-casillas"', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const visorCasillas = compiled.querySelector('[data-testid="palabra-casillas"]');
    expect(visorCasillas).not.toBeNull();

    const slots = compiled.querySelectorAll('[data-testid="pixel-slot"]');
    // Para la letra A, la longitud es 6 (ARCADE)
    expect(slots.length).toBe(6);
    expect(visorCasillas?.textContent).toContain('6 LETRAS');
  });

  it('debe permitir volver al lobby llamando a volverAlLobby()', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const volverBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="volver-lobby-btn"]');
    expect(volverBtn).not.toBeNull();

    volverBtn?.click();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/']);
  });

  it('debe permitir seleccionar modalidad reducida y crear una nueva ronda local', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const selector = compiled.querySelector<HTMLSelectElement>('[data-testid="modalidad-rosco"]');
    expect(selector).not.toBeNull();

    selector!.value = 'REDUCIDO';
    selector!.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(roscoService.modalidad()).toBe('REDUCIDO');
    expect(roscoService.partida()?.estadoPartida).toBe('EN_PROGRESO');
    expect(roscoService.partida()?.letras).toHaveLength(12);
    expect(compiled.querySelector('.console-mode-tag')?.textContent?.trim()).toBe('12 LETRAS');
    expect(httpMock.post).toHaveBeenCalled();
    expect(httpMock.get).not.toHaveBeenCalled();
  });

  it('debe pasar palabra y actualizar la letra activa a la siguiente al pulsar pasapalabra-btn', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const pasapalabraBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="pasapalabra-btn"]');
    expect(pasapalabraBtn).not.toBeNull();

    pasapalabraBtn?.click();
    fixture.detectChanges();

    // La letra A ahora debe ser PASADA
    const nodoA = compiled.querySelector('[data-testid="letra-nodo-A"]');
    expect(nodoA?.classList.contains('letra-pasada')).toBe(true);

    // La letra B ahora debe ser ACTUAL
    const nodoB = compiled.querySelector('[data-testid="letra-nodo-B"]');
    expect(nodoB?.classList.contains('letra-actual')).toBe(true);

    const elementoActivo = compiled.querySelector('[data-testid="letra-activa"]');
    expect(elementoActivo?.textContent?.trim()).toBe('B');
  });

  it('debe renderizar el input de respuesta con placeholder y limpiar texto al responder', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]');
    expect(input).not.toBeNull();
    expect(input?.placeholder).toBe('ESCRIBE TU RESPUESTA...');

    component.textoRespuesta = 'arcade';
    fixture.detectChanges();

    const enviarBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="enviar-btn"]');
    expect(enviarBtn).not.toBeNull();
    enviarBtn?.click();
    fixture.detectChanges();

    // Letra A acertada y puntaje 100
    const nodoA = compiled.querySelector('[data-testid="letra-nodo-A"]');
    expect(nodoA?.classList.contains('letra-acertada')).toBe(true);
    expect(roscoService.partida()?.puntaje).toBe(100);

    // Texto limpio tras enviar
    expect(component.textoRespuesta).toBe('');
  });

  it('debe enviar respuesta al presionar tecla Enter en el input', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]');
    expect(input).not.toBeNull();

    component.textoRespuesta = 'arcade';
    fixture.detectChanges();

    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
    input?.dispatchEvent(enterEvent);
    fixture.detectChanges();

    const nodoA = compiled.querySelector('[data-testid="letra-nodo-A"]');
    expect(nodoA?.classList.contains('letra-acertada')).toBe(true);
    expect(roscoService.partida()?.puntaje).toBe(100);
    expect(component.textoRespuesta).toBe('');
  });

  it('debe revelar la respuesta correcta antes de avanzar tras una respuesta incorrecta', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]');
    component.textoRespuesta = 'incorrecta';
    fixture.detectChanges();

    const enviarBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="enviar-btn"]');
    enviarBtn?.click();
    fixture.detectChanges();

    const revelado = compiled.querySelector('[data-testid="respuesta-correcta-revelada"]');
    expect(revelado).not.toBeNull();
    expect(revelado?.textContent).toContain('ARCADE');
    expect(input?.disabled).toBe(false);
    expect(input?.readOnly).toBe(true);
    expect(document.activeElement).toBe(input);
    expect(compiled.querySelector('[data-testid="letra-nodo-A"]')?.classList.contains('letra-errada')).toBe(true);

    vi.advanceTimersByTime(1800);
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="respuesta-correcta-revelada"]')).toBeNull();
    expect(compiled.querySelector('[data-testid="letra-nodo-A"]')?.classList.contains('letra-errada')).toBe(true);
    expect(compiled.querySelector('[data-testid="letra-nodo-B"]')?.classList.contains('letra-actual')).toBe(true);
  });

  it.each(['', '   '])('revela la solución para respuesta vacía o espacios %j en modo local', (respuesta) => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]')!;
    input.focus();
    component.textoRespuesta = respuesta;
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="respuesta-correcta-revelada"]')?.textContent).toContain('ARCADE');
    expect(document.activeElement).toBe(input);
    expect(input.readOnly).toBe(true);
    expect(input.disabled).toBe(false);
    expect(roscoService.letraActual()?.letra).toBe('A');
    vi.advanceTimersByTime(1800);
    fixture.detectChanges();
    expect(input.readOnly).toBe(false);
    expect(roscoService.letraActual()?.letra).toBe('B');
  });

  it('conserva texto y foco ante longitud excesiva y permite corregir y enviar', async () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]')!;
    const valor = '😀'.repeat(128);
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('[data-testid="enviar-btn"]')!.click();
    fixture.detectChanges();
    expect(input.value).toBe(valor);
    expect(document.activeElement).toBe(input);
    expect(input.readOnly).toBe(false);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(compiled.querySelector('[data-testid="error-respuesta"]')?.textContent).toContain('255');
    expect(roscoService.letraActual()?.letra).toBe('A');
    expect(roscoService.respuestaCorrectaRevelada()).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(roscoService.tiempoRestante()).toBe(119);
    input.value = 'arcade';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(compiled.querySelector('[data-testid="error-respuesta"]')).toBeNull();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(roscoService.letraActual()?.letra).toBe('B');
    expect(input.value).toBe('');
    expect(document.activeElement).toBe(input);
  });

  it('debe solicitar pista, mostrar aviso de pista en banner y revelar caracter en casillas', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const pistaBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="pista-btn"]');
    expect(pistaBtn).not.toBeNull();
    expect(pistaBtn?.disabled).toBe(false);

    // Antes de pedir pista, valor es 100
    const banner = compiled.querySelector('[data-testid="valor-ronda"]');
    expect(banner?.textContent).toContain('100 PTS');

    pistaBtn?.click();
    fixture.detectChanges();

    // Con pista, banner muestra 50 PTS y aviso
    expect(banner?.textContent).toContain('50 PTS');
    expect(banner?.textContent).toContain('(CON PISTA)');

    // El botón pista ahora debe estar deshabilitado
    expect(pistaBtn?.disabled).toBe(true);

    // Las casillas deben tener al menos un pixel-revelado con la letra 'A'
    const slots = compiled.querySelectorAll('[data-testid="pixel-slot"]');
    expect(slots[0].textContent).toBe('A');
    expect(slots[0].classList.contains('pixel-revelado')).toBe(true);
  });

  it('debe deshabilitar input y botones de acción si el tiempo se agota', () => {
    roscoService.iniciarPartida(1);
    vi.advanceTimersByTime(2000);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const input = compiled.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]');
    const enviarBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="enviar-btn"]');
    const pasapalabraBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="pasapalabra-btn"]');
    const pistaBtn = compiled.querySelector<HTMLButtonElement>('[data-testid="pista-btn"]');

    expect(input?.disabled).toBe(true);
    expect(enviarBtn?.disabled).toBe(true);
    expect(pasapalabraBtn?.disabled).toBe(true);
    expect(pistaBtn?.disabled).toBe(true);
  });

});
