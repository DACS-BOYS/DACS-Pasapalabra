import { test, expect, Page } from '@playwright/test';
import { LETRAS_ROSCO, LetraRosco, PartidaRosco } from '../src/app/core/models/rosco.model';

test.describe.serial('Pantalla de Rosco - generación y acciones de ronda (DG-21, DG-22 & DG-27)', () => {
  let page: Page;
  let partidaApi: PartidaRosco | null = null;
  const modalidadesSolicitadas: string[] = [];

  const crearPartida = (modalidad = 'COMPLETO'): PartidaRosco => {
    const letrasSeleccionadas = modalidad === 'REDUCIDO' ? LETRAS_ROSCO.slice(0, 13) : LETRAS_ROSCO;
    const letras: LetraRosco[] = letrasSeleccionadas.map((letra, index) => {
      const palabra = letra === 'A' ? 'ARCADE' : letra === 'B' ? 'BIT' : letra === 'C' ? 'CARTUCHO' : letra.repeat(5);
      return {
        letra,
        estado: index === 0 ? 'ACTUAL' : 'PENDIENTE',
        definicion: letra === 'A'
          ? 'Máquina recreativa de videojuegos accionada por monedas.'
          : `Definición para la letra ${letra}`,
        longitud: palabra.length,
        prefijo: 'EMPIEZA_CON',
        letrasPista: Array.from({ length: palabra.length }, () => null),
        pistaUsada: false,
        puntosPotenciales: 100,
      };
    });
    return {
      idPartida: 'e2e-rosco',
      puntaje: 0,
      tiempoRestante: 120,
      letras,
      indiceActual: 0,
      estadoPartida: 'EN_PROGRESO',
    };
  };

  const avanzar = (estadoActual: 'ACERTADA' | 'ERRADA' | 'PASADA', correcta = false): void => {
    if (!partidaApi) return;
    const letras = [...partidaApi.letras];
    letras[partidaApi.indiceActual] = { ...letras[partidaApi.indiceActual], estado: estadoActual };
    const siguiente = letras.findIndex((letra, indice) =>
      indice !== partidaApi!.indiceActual && (letra.estado === 'PENDIENTE' || letra.estado === 'PASADA'));
    if (siguiente < 0) {
      partidaApi = {
        ...partidaApi,
        letras,
        estadoPartida: 'COMPLETADA',
        puntaje: partidaApi.puntaje + (correcta ? (letras[partidaApi.indiceActual].puntosPotenciales ?? 100) : 0),
      };
      return;
    }
    letras[siguiente] = { ...letras[siguiente], estado: 'ACTUAL' };
    partidaApi = {
      ...partidaApi,
      letras,
      indiceActual: siguiente,
      puntaje: partidaApi.puntaje + (correcta ? (letras[partidaApi.indiceActual].puntosPotenciales ?? 100) : 0),
    };
  };

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
    const appOrigin = new URL(process.env['PLAYWRIGHT_BASE_URL'] ?? 'http://127.0.0.1:4200').origin;
    await page.route('**/*', async (route) => {
      if (new URL(route.request().url()).origin !== appOrigin) {
        await route.fulfill({ status: 204, body: '' });
        return;
      }
      await route.continue();
    });
    await page.route('**/auth/**', async (route) => {
      const requestUrl = new URL(route.request().url());
      if (requestUrl.pathname.endsWith('/3p-cookies/step1.html')) {
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<script>parent.postMessage("supported", "*")</script>',
        });
        return;
      }

      const redirectUri = requestUrl.searchParams.get('redirect_uri');
      if (!redirectUri) {
        await route.fulfill({ status: 404, body: 'Keycloak is not used by the Rosco E2E.' });
        return;
      }

      const callback = new URL(redirectUri);
      callback.hash = new URLSearchParams({
        error: 'login_required',
        state: requestUrl.searchParams.get('state') ?? '',
      }).toString();
      await route.fulfill({ status: 302, headers: { location: callback.toString() } });
    });
    await page.route('**/api/game/rosco/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      if (request.method() === 'POST' && path.endsWith('/start')) {
        const modalidad = url.searchParams.get('modalidad') ?? 'COMPLETO';
        modalidadesSolicitadas.push(modalidad);
        partidaApi = crearPartida(modalidad);
        await route.fulfill({ status: 200, json: partidaApi });
      } else if (request.method() === 'POST' && path.endsWith('/validate') && partidaApi) {
        const body = request.postDataJSON() as { respuesta: string };
        const actual = partidaApi.letras[partidaApi.indiceActual];
        const solucion = actual.letra === 'A' ? 'ARCADE' : actual.letra === 'B' ? 'BIT' : actual.letra.repeat(5);
        const correcta = body.respuesta.trim().toUpperCase() === solucion;
        avanzar(correcta ? 'ACERTADA' : 'ERRADA', correcta);
        await route.fulfill({
          status: 200,
          json: {
            esCorrecta: correcta,
            puntosOtorgados: correcta ? 100 : 0,
            nuevoPuntaje: partidaApi.puntaje,
            nuevoEstado: correcta ? 'ACERTADA' : 'ERRADA',
            partidaFinalizada: partidaApi.estadoPartida !== 'EN_PROGRESO',
          },
        });
      } else if (request.method() === 'POST' && path.endsWith('/pass') && partidaApi) {
        avanzar('PASADA');
        await route.fulfill({ status: 200, json: partidaApi });
      } else if (request.method() === 'POST' && path.endsWith('/hint') && partidaApi) {
        const index = partidaApi.indiceActual;
        const actual = partidaApi.letras[index];
        const pistas = [...(actual.letrasPista ?? Array.from({ length: actual.longitud }, () => null))];
        pistas[0] = actual.letra === 'B' ? 'B' : actual.letra;
        const letras = [...partidaApi.letras];
        letras[index] = { ...actual, letrasPista: pistas, pistaUsada: true, puntosPotenciales: 50 };
        partidaApi = { ...partidaApi, letras };
        await route.fulfill({
          status: 200,
          json: { letraPista: pistas[0], posicion: 0, letrasReveladas: pistas, puntajePotencial: 50 },
        });
      } else if (request.method() === 'GET' && partidaApi) {
        await route.fulfill({ status: 200, json: partidaApi });
      } else if (request.method() === 'POST' && path.endsWith('/finish') && partidaApi) {
        partidaApi = { ...partidaApi, estadoPartida: 'COMPLETADA' };
        await route.fulfill({ status: 200, json: partidaApi });
      } else {
        await route.fulfill({ status: 404, json: { message: 'Not found' } });
      }
    });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. Inicia el Rosco sin autenticación ni servicios externos', async () => {
    await page.goto('/rosco');
    await expect(page.getByTestId('letra-activa')).toHaveText('A');
    expect(page.url()).toContain('/rosco');
  });

  test('2. Debe renderizar correctamente las 25 fichas circulares de letras (.letra-nodo)', async () => {
    // Verificar que existen exactamente las 25 letras estándar de Pasapalabra
    const nodos = page.locator('.letra-nodo');
    await expect(nodos).toHaveCount(25);

    // Verificar presencia de nodos de la A a la Z (excluyendo K y W)
    for (const letra of LETRAS_ROSCO) {
      const nodo = page.getByTestId(`letra-nodo-${letra}`);
      await expect(nodo).toBeVisible();
      await expect(nodo).toContainText(letra);
    }
  });

  test('3. Debe verificar que la letra A esté activa con su estilo diferencial (data-testid="letra-activa")', async () => {
    // 1. Comprobar el nodo activo
    const letraActiva = page.getByTestId('letra-activa');
    await expect(letraActiva).toBeVisible();
    await expect(letraActiva).toHaveText('A');

    // 2. Comprobar que el nodo A tiene la clase de estado letra-actual
    const nodoA = page.getByTestId('letra-nodo-A');
    await expect(nodoA).toHaveClass(/letra-actual/);
  });

  test('4. Debe verificar el temporizador digital corriendo (data-testid="rosco-timer")', async () => {
    const timerEl = page.getByTestId('rosco-timer');
    await expect(timerEl).toBeVisible();

    const t1Text = await timerEl.innerText();
    const t1 = parseInt(t1Text.trim(), 10);
    expect(t1).toBeGreaterThan(0);

    // Esperar al menos 1.5 segundos para comprobar decremento en vivo
    await page.waitForTimeout(1600);

    const t2Text = await timerEl.innerText();
    const t2 = parseInt(t2Text.trim(), 10);
    expect(t2).toBeLessThan(t1);
  });

  test('5. Debe verificar la definición textual y las casillas de longitud de palabra oculta', async () => {
    // 1. Indicador central de letra y prefijo
    const indicador = page.getByTestId('letra-indicador');
    await expect(indicador).toBeVisible();
    await expect(indicador).toContainText('A');
    await expect(indicador).toContainText('EMPIEZA CON');

    // 2. Definición textual de la letra A
    const definicion = page.getByTestId('definicion-texto');
    await expect(definicion).toBeVisible();
    await expect(definicion).toContainText('Máquina recreativa');

    // 3. Casillas de la palabra oculta (ARCADE = 6 letras)
    const casillasContainer = page.getByTestId('palabra-casillas');
    await expect(casillasContainer).toBeVisible();
    await expect(casillasContainer).toContainText('6 LETRAS');

    const slots = page.locator('.pixel-slot');
    await expect(slots).toHaveCount(6);
  });

  test('6. Debe auditar Turno 1 (Acierto Letra A), Turno 2 (Pista y Error Letra B) y Turno 3 (Pasapalabra Letra C) - DG-27', async () => {
    const respuestaInput = page.getByTestId('respuesta-input');
    const enviarBtn = page.getByTestId('enviar-btn');
    const pistaBtn = page.getByTestId('pista-btn');
    const pasapalabraBtn = page.getByTestId('pasapalabra-btn');
    const valorRonda = page.getByTestId('valor-ronda');
    const letraActiva = page.getByTestId('letra-activa');

    // --- TURNO 1: LETRA A ---
    // Verificar estado inicial en letra A
    await expect(letraActiva).toHaveText('A');
    await expect(valorRonda).toContainText('100 PTS');
    await expect(respuestaInput).toBeVisible();
    await expect(enviarBtn).toBeVisible();

    // Escribir "arcade" en el input y enviar
    await respuestaInput.fill('arcade');
    await enviarBtn.click();

    // Letra A se marca en verde (.letra-acertada)
    const nodoA = page.getByTestId('letra-nodo-A');
    await expect(nodoA).toHaveClass(/letra-acertada/);

    // Puntaje pasa a 100 PTS en la barra superior
    const scoreBadge = page.locator('.stat-number');
    await expect(scoreBadge).toHaveText('100');

    // El turno avanza a la letra B
    await expect(letraActiva).toHaveText('B');
    const nodoB = page.getByTestId('letra-nodo-B');
    await expect(nodoB).toHaveClass(/letra-actual/);

    // Verificar que el input de respuesta se haya limpiado
    await expect(respuestaInput).toHaveValue('');

    // --- TURNO 2: LETRA B ---
    // Presionar "PEDIR PISTA"
    await expect(pistaBtn).toBeEnabled();
    await pistaBtn.click();

    // Una casilla muestra una letra revelada y el valor baja a 50 PTS
    const slotRevelado = page.locator('.pixel-slot.pixel-revelado');
    await expect(slotRevelado).toHaveCount(1);
    await expect(valorRonda).toContainText('50 PTS');
    await expect(valorRonda).toContainText('(CON PISTA)');

    // El botón de pista queda deshabilitado
    await expect(pistaBtn).toBeDisabled();

    // Escribir respuesta errónea "ZZZ" y enviar
    await respuestaInput.fill('ZZZ');
    await enviarBtn.click();

    // Letra B se marca en rojo (.letra-errada)
    await expect(nodoB).toHaveClass(/letra-errada/);

    // El puntaje se mantiene en 100 PTS
    await expect(scoreBadge).toHaveText('100');

    // El turno avanza a la letra C
    await expect(letraActiva).toHaveText('C');
    const nodoC = page.getByTestId('letra-nodo-C');
    await expect(nodoC).toHaveClass(/letra-actual/);

    // Verificar que el input de respuesta se haya limpiado
    await expect(respuestaInput).toHaveValue('');

    // --- TURNO 3: LETRA C ---
    // Presionar "PASAPALABRA"
    await expect(pasapalabraBtn).toBeEnabled();
    await pasapalabraBtn.click();

    // Letra C se marca en amarillo (.letra-pasada)
    await expect(nodoC).toHaveClass(/letra-pasada/);

    // El puntaje se mantiene en 100 PTS
    await expect(scoreBadge).toHaveText('100');

    // El turno avanza a la letra D
    await expect(letraActiva).toHaveText('D');
    const nodoD = page.getByTestId('letra-nodo-D');
    await expect(nodoD).toHaveClass(/letra-actual/);

    // Verificar que el input de respuesta se mantenga limpio
    await expect(respuestaInput).toHaveValue('');
  });

  test('7. Debe seleccionar modo reducido e iniciar una nueva ronda', async () => {
    const selector = page.getByTestId('modalidad-rosco');
    await selector.selectOption('REDUCIDO');
    await expect(page.getByTestId('letra-activa')).toHaveText('A');
    expect(modalidadesSolicitadas).toContain('REDUCIDO');
    expect(partidaApi?.letras).toHaveLength(13);
    expect(partidaApi?.letras.every(({ letra }) => LETRAS_ROSCO.includes(letra))).toBe(true);
  });

  test('8. Debe completar la ronda y permitir reiniciarla', async () => {
    test.setTimeout(60_000);
    const respuestaInput = page.getByTestId('respuesta-input');
    const enviarBtn = page.getByTestId('enviar-btn');
    const letrasRonda = partidaApi?.letras.map(({ letra }) => letra) ?? LETRAS_ROSCO;
    for (const letra of letrasRonda) {
      await expect(page.getByTestId('letra-activa')).toHaveText(letra);
      const respuesta = letra === 'A' ? 'ARCADE' : letra === 'B' ? 'BIT' : letra === 'C' ? 'CARTUCHO' : letra.repeat(5);
      await respuestaInput.fill(respuesta);
      await enviarBtn.click();
    }

    await expect(page.getByTestId('game-over-overlay')).toBeVisible();
    await page.getByTestId('summary-replay-btn').click();
    await expect(page.getByTestId('letra-activa')).toHaveText('A');
    expect(modalidadesSolicitadas.at(-1)).toBe('REDUCIDO');
  });

  test('9. Debe finalizar la ronda al retornar al Lobby', async () => {
    const finishRequest = page.waitForRequest((request) =>
      request.method() === 'POST' && request.url().includes('/game/rosco/e2e-rosco/finish'));
    const volverBtn = page.getByTestId('volver-lobby-btn');
    await expect(volverBtn).toBeVisible();
    await volverBtn.click();
    await finishRequest;

    // Confirmar que regresamos al Lobby
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.getByTestId('kiosk-section')).toBeVisible();
  });
});
