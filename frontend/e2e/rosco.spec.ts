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
    await respuesta.press('x');
    await expect(respuesta).toHaveValue('');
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
});
