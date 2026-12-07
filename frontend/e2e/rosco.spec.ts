import { test, expect, Page } from '@playwright/test';
import { BANCO_PALABRAS_ROSCO } from '../src/app/core/services/rosco.bank';
import { LETRAS_ROSCO } from '../src/app/core/models/rosco.model';

const appBaseUrl = process.env['PLAYWRIGHT_BASE_URL'] ?? 'http://127.0.0.1:4200';

test.describe.serial('Rosco local', () => {
  let page: Page;
  const llamadasRosco: string[] = [];

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
    const appOrigin = new URL(appBaseUrl).origin;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.includes('/api/game/rosco')) {
        llamadasRosco.push(`${request.method()} ${request.url()}`);
      }
    });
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
    await page.route('**/api/game/rosco/start**', (route) => route.fulfill({ status: 503 }));
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('starts with all 24 canonical letters and displays the local bank entry', async () => {
    await page.goto(new URL('/rosco', appBaseUrl).toString());
    const consoleBox = await page.locator('.rosco-console-panel').boundingBox();
    const wheelBox = await page.locator('.rosco-wheel-section').boundingBox();
    expect(consoleBox).not.toBeNull();
    expect(wheelBox).not.toBeNull();
    expect(wheelBox!.x).toBeGreaterThan(consoleBox!.x);
    expect(wheelBox!.x).toBeGreaterThanOrEqual(consoleBox!.x + consoleBox!.width);
    await expect(page.getByTestId('letra-activa')).toHaveText('A');
    await expect(page.locator('.letra-nodo')).toHaveCount(24);
    for (const letra of LETRAS_ROSCO) {
      await expect(page.getByTestId(`letra-nodo-${letra}`)).toBeVisible();
    }

    await expect(page.getByTestId('definicion-texto')).toContainText(
      BANCO_PALABRAS_ROSCO.A.definicion,
    );
    await expect(page.getByTestId('palabra-casillas')).toContainText('6 LETRAS');
    await expect(page.getByTestId('rosco-timer')).toHaveText('120');
    expect(llamadasRosco.some((call) => call.includes('/api/game/rosco/start'))).toBe(true);
  });

  test('runs answer, hint and pass interactions locally', async () => {
    const respuesta = page.getByTestId('respuesta-input');
    await respuesta.fill(BANCO_PALABRAS_ROSCO.A.palabra.toLowerCase());
    await page.getByTestId('enviar-btn').click();
    await expect(page.getByTestId('letra-activa')).toHaveText('B');
    await expect(page.getByTestId('letra-nodo-A')).toHaveClass(/letra-acertada/);
    await expect(page.locator('.stat-number')).toHaveText('100');

    await page.getByTestId('pista-btn').click();
    await expect(page.getByTestId('valor-ronda')).toContainText('50 PTS');
    await expect(page.locator('.pixel-revelado')).toHaveCount(1);
    await respuesta.fill('incorrecta');
    await page.getByTestId('enviar-btn').click();
    await expect(page.getByTestId('respuesta-correcta-revelada')).toBeVisible();
    await expect(page.getByTestId('respuesta-correcta-revelada')).toContainText('BIT');
    await expect(respuesta).toHaveAttribute('readonly', '');
    await expect(respuesta).toBeFocused();
    const tiempoPausado = await page.getByTestId('rosco-timer').innerText();
    await respuesta.press('x');
    await expect(respuesta).toHaveValue('');
    await expect(page.getByTestId('rosco-timer')).toHaveText(tiempoPausado);
    await expect(page.getByTestId('respuesta-correcta-revelada')).not.toBeVisible({ timeout: 3000 });
    await expect(respuesta).toBeFocused();
    await expect(respuesta).not.toHaveAttribute('readonly');
    await expect(page.getByTestId('letra-nodo-B')).toHaveClass(/letra-errada/);
    await expect(page.getByTestId('letra-activa')).toHaveText('C');

    await page.getByTestId('pasapalabra-btn').click();
    await expect(page.getByTestId('letra-nodo-C')).toHaveClass(/letra-pasada/);
    await expect(page.getByTestId('letra-activa')).toHaveText('D');
    expect(llamadasRosco.every((call) => call.includes('/api/game/rosco/start'))).toBe(true);
  });

  test('starts a canonical 12-letter reduced game, completes it, and restarts locally', async () => {
    await page.getByTestId('modalidad-rosco').selectOption('REDUCIDO');
    await expect(page.getByTestId('rosco-timer')).toHaveText('120');
    await expect(page.locator('.letra-nodo')).toHaveCount(12);
    await expect(page.locator('.console-mode-tag')).toHaveText('12 LETRAS');

    const letras = await page.locator('.letra-nodo').evaluateAll((nodos) =>
      nodos.map((nodo) => nodo.getAttribute('data-letra') ?? ''),
    );
    expect(letras).toHaveLength(12);
    expect(letras).toEqual(LETRAS_ROSCO.filter((letra) => letras.includes(letra)));

    const respuesta = page.getByTestId('respuesta-input');
    for (const letra of letras) {
      await expect(page.getByTestId('letra-activa')).toHaveText(letra);
      await respuesta.fill(BANCO_PALABRAS_ROSCO[letra].palabra);
      await page.getByTestId('enviar-btn').click();
    }

    await expect(page.getByTestId('game-over-overlay')).toBeVisible();
    await page.getByTestId('summary-replay-btn').click();
    await expect(page.getByTestId('rosco-timer')).toHaveText('120');
    await expect(page.locator('.letra-nodo')).toHaveCount(12);
    await expect(page.getByTestId('letra-activa')).toHaveText(/./);
    expect(llamadasRosco.every((call) => call.includes('/api/game/rosco/start'))).toBe(true);
  });

  test('navigates to lobby without sending a Rosco finish request', async () => {
    await page.getByTestId('volver-lobby-btn').click();
    await page.waitForURL((url) => url.pathname === new URL('/', appBaseUrl).pathname);
    await expect(page.getByTestId('kiosk-section')).toBeVisible();
    expect(llamadasRosco.every((call) => call.includes('/api/game/rosco/start'))).toBe(true);
  });

  test('reveals the server solution on the last letter until the mocked resume completes', async () => {
    const partida = {
      idPartida: 'servidor', puntaje: 0, tiempoRestante: 90, indiceActual: 0,
      estadoPartida: 'EN_PROGRESO',
      letras: [{ letra: 'A', estado: 'ACTUAL', definicion: 'Definición del servidor', longitud: 8, prefijo: 'EMPIEZA_CON' }],
    };
    await page.route('**/api/game/rosco/start**', (route) => route.fulfill({ json: partida }));
    await page.route('**/api/game/rosco/validate', (route) => route.fulfill({
      json: { esCorrecta: false, palabraSolucion: 'SERVIDOR', puntosOtorgados: 0, nuevoPuntaje: 0, nuevoEstado: 'ERRADA', partidaFinalizada: false, tiempoRestante: 89 },
    }));
    await page.route('**/api/game/rosco/servidor/resume', (route) => route.fulfill({
      json: { ...partida, indiceActual: -1, estadoPartida: 'COMPLETADA', tiempoRestante: 0, letras: [{ ...partida.letras[0], estado: 'ERRADA' }] },
    }));
    await page.route('**/api/game/rosco/servidor/confirm', (route) => route.fulfill({
      json: { ...partida, indiceActual: -1, estadoPartida: 'COMPLETADA', tiempoRestante: 0, letras: [{ ...partida.letras[0], estado: 'ERRADA' }] },
    }));
    await page.goto(new URL('/rosco', appBaseUrl).toString());
    await expect(page.getByTestId('definicion-texto')).toHaveText('Definición del servidor');
    const snapshot = await page.evaluate(async () => {
      const input = document.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]')!;
      input.focus();
      input.value = 'fallo';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      for (let i = 0; i < 100 && !document.querySelector('[data-testid="respuesta-correcta-revelada"]'); i++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      const banner = document.querySelector('[data-testid="respuesta-correcta-revelada"]')?.textContent;
      const focused = document.activeElement === input;
      const readonly = input.readOnly;
      const disabled = document.querySelector<HTMLButtonElement>('[data-testid="pasapalabra-btn"]')!.disabled;
      const before = document.querySelector('[data-testid="rosco-timer"]')!.textContent;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return {
        banner, focused, readonly, disabled, before,
        after: document.querySelector('[data-testid="rosco-timer"]')!.textContent,
        ended: !!document.querySelector('[data-testid="game-over-overlay"]'),
      };
    });
    expect(snapshot.banner).toContain('SERVIDOR');
    expect(snapshot.focused && snapshot.readonly && snapshot.disabled).toBe(true);
    expect(snapshot.before).toBe('89');
    expect(snapshot.after).toBe(snapshot.before);
    expect(snapshot.ended).toBe(false);
    await expect(page.getByTestId('game-over-overlay')).toBeVisible();
  });

  test('sends empty and whitespace answers to the mocked server and reveals before resuming', async () => {
    const letras = ['A', 'B', 'C'].map((letra, index) => ({
      letra, estado: index === 0 ? 'ACTUAL' : 'PENDIENTE', definicion: `Definición ${letra}`,
      longitud: 6, prefijo: 'EMPIEZA_CON',
    }));
    const partida = { idPartida: 'vacios', puntaje: 0, tiempoRestante: 90, indiceActual: 0, estadoPartida: 'EN_PROGRESO', letras };
    const respuestas: string[] = [];
    let indice = 0;
    await page.route('**/api/game/rosco/start**', (route) => route.fulfill({ json: partida }));
    await page.route('**/api/game/rosco/validate', (route) => {
      respuestas.push(route.request().postDataJSON().respuesta);
      return route.fulfill({ json: { esCorrecta: false, palabraSolucion: indice === 0 ? 'ARCADE' : 'BIT',
        puntosOtorgados: 0, nuevoPuntaje: 0, nuevoEstado: 'ERRADA', partidaFinalizada: false, tiempoRestante: 89 } });
    });
    await page.route('**/api/game/rosco/vacios/resume', (route) => {
      indice++;
      return route.fulfill({ json: { ...partida, indiceActual: indice, tiempoRestante: 89,
        letras: letras.map((letra, i) => ({ ...letra, estado: i < indice ? 'ERRADA' : i === indice ? 'ACTUAL' : 'PENDIENTE' })) } });
    });
    await page.goto(new URL('/rosco', appBaseUrl).toString());
    await expect(page.getByTestId('definicion-texto')).toHaveText('Definición A');

    for (const [respuesta, solucion, siguiente] of [['', 'ARCADE', 'B'], ['   ', 'BIT', 'C']]) {
      const snapshot = await page.evaluate(async (value) => {
        const input = document.querySelector<HTMLInputElement>('[data-testid="respuesta-input"]')!;
        input.focus();
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        for (let i = 0; i < 100 && !document.querySelector('[data-testid="respuesta-correcta-revelada"]'); i++) {
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        const banner = document.querySelector('[data-testid="respuesta-correcta-revelada"]')?.textContent;
        const timer = document.querySelector('[data-testid="rosco-timer"]')!.textContent;
        const focused = document.activeElement === input;
        const readonly = input.readOnly && !input.disabled;
        const blocked = document.querySelector<HTMLButtonElement>('[data-testid="enviar-btn"]')!.disabled;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        return { banner, timer, focused, readonly, blocked,
          after: document.querySelector('[data-testid="rosco-timer"]')!.textContent };
      }, respuesta);
      expect(snapshot.banner).toContain(solucion);
      expect(snapshot.focused && snapshot.readonly && snapshot.blocked).toBe(true);
      expect(snapshot.timer).toBe(snapshot.after);
      await expect(page.getByTestId('letra-activa')).toHaveText(siguiente);
      await expect(page.getByTestId('respuesta-input')).toBeFocused();
      await expect(page.getByTestId('respuesta-input')).not.toHaveAttribute('readonly');
    }
    expect(respuestas).toEqual(['', '   ']);
  });

  test('rejects overlong UTF-16 input locally and with a mocked server, then accepts a retry', async () => {
    let conectado = false;
    const respuestas: string[] = [];
    const letras = ['A', 'B'].map((letra, index) => ({
      letra, estado: index === 0 ? 'ACTUAL' : 'PENDIENTE', definicion: `Servidor ${letra}`,
      longitud: 6, prefijo: 'EMPIEZA_CON',
    }));
    const partida = { idPartida: 'limite', puntaje: 0, tiempoRestante: 90, indiceActual: 0, estadoPartida: 'EN_PROGRESO', letras };
    await page.route('**/api/game/rosco/start**', (route) =>
      conectado ? route.fulfill({ json: partida }) : route.fulfill({ status: 503 }));
    await page.route('**/api/game/rosco/validate', (route) => {
      respuestas.push(route.request().postDataJSON().respuesta);
      return route.fulfill({ json: { esCorrecta: true, palabraSolucion: null, puntosOtorgados: 100,
        nuevoPuntaje: 100, nuevoEstado: 'ACERTADA', partidaFinalizada: false, tiempoRestante: 89 } });
    });
    await page.route('**/api/game/rosco/limite', (route) => route.fulfill({
      json: { ...partida, puntaje: 100, indiceActual: 1, tiempoRestante: 89,
        letras: letras.map((letra, i) => ({ ...letra, estado: i === 0 ? 'ACERTADA' : 'ACTUAL' })) },
    }));
    for (const servidor of [false, true]) {
      conectado = servidor;
      await page.goto(new URL('/rosco', appBaseUrl).toString());
      await expect(page.getByTestId('letra-activa')).toHaveText('A');
      if (servidor) await expect(page.getByTestId('definicion-texto')).toHaveText('Servidor A');
      const input = page.getByTestId('respuesta-input');
      const largo = '😀'.repeat(128);
      await input.fill(largo);
      await page.getByTestId('enviar-btn').click();
      await expect(page.getByTestId('error-respuesta')).toContainText('255');
      await expect(input).toHaveValue(largo);
      await expect(input).toBeFocused();
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await expect(input).not.toHaveAttribute('readonly');
      await expect(page.getByTestId('letra-activa')).toHaveText('A');
      await expect(page.getByTestId('respuesta-correcta-revelada')).toHaveCount(0);
      expect(respuestas).toEqual([]);
      const tiempo = Number(await page.getByTestId('rosco-timer').innerText());
      await expect.poll(async () => Number(await page.getByTestId('rosco-timer').innerText())).toBeLessThan(tiempo);
      await input.fill('arcade');
      await expect(page.getByTestId('error-respuesta')).toHaveCount(0);
      await input.press('Enter');
      await expect(page.getByTestId('letra-activa')).toHaveText('B');
      expect(respuestas).toEqual(servidor ? ['arcade'] : []);
    }
  });
});
