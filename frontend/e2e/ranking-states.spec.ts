import { expect, test } from '@playwright/test';

const appBaseUrl = process.env['PLAYWRIGHT_BASE_URL'] ?? 'http://127.0.0.1:4200';

test('ranking: carga, datos simulados, filtros, vacío y error', async ({ page }) => {
  const origin = new URL(appBaseUrl).origin;
  await page.route('**/*', async route => {
    if (new URL(route.request().url()).origin !== origin) {
      await route.fulfill({ status: 204 });
    } else {
      await route.continue();
    }
  });
  await page.route('**/auth/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/3p-cookies/step1.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<script>parent.postMessage("supported", "*")</script>' });
      return;
    }
    const redirect = url.searchParams.get('redirect_uri');
    if (!redirect) {
      await route.fulfill({ status: 404 });
      return;
    }
    const callback = new URL(redirect);
    callback.hash = new URLSearchParams({ error: 'login_required', state: url.searchParams.get('state') ?? '' }).toString();
    await route.fulfill({ status: 302, headers: { location: callback.toString() } });
  });
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/ranking/top**', async route => {
    const url = new URL(route.request().url());
    const periodo = url.searchParams.get('periodo');
    const modo = url.searchParams.get('modo');
    if (modo === 'TRIVIA') {
      await route.fulfill({ status: 500 });
      return;
    }
    if (periodo === 'SEMANAL' && modo === 'TODOS') await wait;
    const topJugadores = modo === 'ROSCO' ? [] : [{
      posicion: 1, idUsuario: 'subject-1', username: 'NombreDePrueba',
      avatarUrl: '', avatarSet: 'set1', modoJuego: 'ROSCO',
      puntaje: 100, aciertos: 1, totalPreguntas: 1, fechaRegistro: '2026-01-01T00:00:00Z',
    }];
    await route.fulfill({ json: { periodo, modoJuego: modo, totalJugadores: topJugadores.length, topJugadores, posicionUsuarioActual: null } });
  });
  await page.goto(new URL('/ranking', appBaseUrl).toString());
  await expect(page.getByTestId('ranking-loading')).toBeVisible();
  release();
  await expect(page.getByTestId('podium-1')).toContainText('NombreDePrueba');
  await page.getByTestId('tab-global').click();
  await expect(page.getByTestId('podium-1')).toContainText('NombreDePrueba');
  await page.getByTestId('filter-rosco').click();
  await expect(page.getByTestId('ranking-empty')).toBeVisible();
  await expect(page.getByTestId('ranking-row')).toHaveCount(0);
  await page.getByTestId('filter-trivia').click();
  await expect(page.getByTestId('ranking-error')).toBeVisible();
  await expect(page.getByTestId('ranking-row')).toHaveCount(0);
});
