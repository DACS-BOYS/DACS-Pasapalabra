import { expect, test } from '@playwright/test';

const base = process.env['PLAYWRIGHT_BASE_URL'] ?? 'http://127.0.0.1:4200';
const trivia = {
  idPartida: 'trivia-1', estadoPartida: 'EN_PROGRESO', puntaje: 0, categoria: 'CIENCIA',
  dificultad: 'FACIL', totalPreguntas: 1, preguntasAcertadas: 0, preguntasErradas: 0,
  preguntaActual: { idPregunta: 'q1', numero: 1, totalPreguntas: 1, categoria: 'CIENCIA',
    dificultad: 'FACIL', enunciado: 'Pregunta', opciones: ['Sí', 'No'], tiempoLimite: 20 },
};
const rosco = {
  idPartida: 'rosco-1', estadoPartida: 'EN_PROGRESO', puntaje: 0, tiempoRestante: 90, indiceActual: 0,
  letras: [{ letra: 'A', estado: 'ACTUAL', definicion: 'Definición', longitud: 3, pistaUsada: false }],
};

test.beforeEach(async ({ page }) => {
  const origin = new URL(base).origin;
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({ status: 204 }));
  await page.route('**/auth/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/3p-cookies/step1.html')) {
      return route.fulfill({ contentType: 'text/html', body: '<script>parent.postMessage("supported", "*")</script>' });
    }
    const redirect = url.searchParams.get('redirect_uri');
    if (!redirect) return route.fulfill({ status: 404 });
    const callback = new URL(redirect);
    callback.hash = new URLSearchParams({ error: 'login_required', state: url.searchParams.get('state') ?? '' }).toString();
    return route.fulfill({ status: 302, headers: { location: callback.toString() } });
  });
});

for (const modo of ['trivia', 'rosco'] as const) {
  test(`${modo}: salir sigue siendo inmediato y el fallo del cierre no muestra avisos`, async ({ page }) => {
    const sub = 'e2e-propietario-sintetico';
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const token = `${encode({ alg: 'none' })}.${encode({ sub, iat: now, exp: now + 3600 })}.synthetic`;
    const errores: string[] = [];
    page.on('console', message => {
      if (message.type() === 'error') errores.push(message.text());
    });
    await page.route('**/auth/**', route => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/3p-cookies/step1.html')) {
        return route.fulfill({ contentType: 'text/html', body: '<script>parent.postMessage("supported", "*")</script>' });
      }
      if (url.pathname.endsWith('/protocol/openid-connect/token')) {
        return route.fulfill({
          json: { access_token: token },
          headers: {
            'access-control-allow-origin': new URL(base).origin,
            'access-control-allow-credentials': 'true',
          },
        });
      }
      const redirect = url.searchParams.get('redirect_uri');
      if (!redirect) return route.fulfill({ status: 404 });
      const callback = new URL(redirect);
      callback.hash = new URLSearchParams({ code: 'codigo-sintetico', state: url.searchParams.get('state') ?? '' }).toString();
      return route.fulfill({ status: 302, headers: { location: callback.toString() } });
    });
    await page.route('**/api/**', route => route.fulfill({ status: 404 }));
    await page.route(`**/api/game/${modo}/start**`, route => route.fulfill({ json: modo === 'trivia' ? trivia : rosco }));
    let cierres = 0;
    let liberarFallo!: () => void;
    let liberarReintento!: () => void;
    const respuestaPendiente = new Promise<void>(resolve => { liberarFallo = resolve; });
    const reintentoPendiente = new Promise<void>(resolve => { liberarReintento = resolve; });
    await page.route(`**/api/game/${modo}/${modo === 'trivia' ? 'trivia-1/finalizar' : 'rosco-1/finish'}`, async route => {
      expect(route.request().method()).toBe('POST');
      expect(route.request().headers()['authorization']).toBe(`Bearer ${token}`);
      cierres++;
      if (cierres === 1) {
        await respuestaPendiente;
        return route.fulfill({ status: 503 });
      }
      await reintentoPendiente;
      return route.fulfill({ json: {
        ...(modo === 'trivia' ? trivia : rosco),
        estadoPartida: modo === 'trivia' ? 'ABANDONADA' : 'FINALIZADA',
      } });
    });
    await page.goto(new URL(`/${modo}`, base).toString());
    await expect(page.getByTestId(modo === 'trivia' ? 'pregunta-enunciado' : 'definicion-texto')).toBeVisible();
    await page.getByTestId('navbar-ranking-link').click();
    await expect(page).toHaveURL(/\/ranking$/, { timeout: 3_000 });
    await expect.poll(() => cierres).toBe(1);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('dacs.pending-game-closures') ?? '[]')))
      .toEqual([{ mode: modo, id: `${modo}-1`, subject: sub }]);
    await expect(page.getByText(/confirmando el abandono|estado en el servidor es desconocido/i)).toHaveCount(0);
    const fallo = page.waitForResponse(response => response.url().includes(
      modo === 'trivia' ? '/trivia-1/finalizar' : '/rosco-1/finish',
    ) && response.status() === 503);
    liberarFallo();
    await fallo;
    await expect.poll(() => errores.some(text => text.includes(`Error técnico al cerrar ${modo} en segundo plano.`))).toBe(true);
    await expect.poll(() => cierres).toBe(2);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('dacs.pending-game-closures') ?? '[]')))
      .toEqual([{ mode: modo, id: `${modo}-1`, subject: sub }]);
    liberarReintento();
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('dacs.pending-game-closures'))).toBeNull();
    await expect(page.getByText(/confirmando el abandono|estado en el servidor es desconocido/i)).toHaveCount(0);
  });
}

test('ranking estimado muestra jugadores y advierte exclusiones por modo', async ({ page }) => {
  await page.route('**/api/ranking/top**', route => {
    const url = new URL(route.request().url());
    const periodo = url.searchParams.get('periodo') ?? 'SEMANAL';
    const modoJuego = url.searchParams.get('modo') ?? 'TODOS';
    const estimado = periodo === 'GLOBAL' && modoJuego === 'TODOS';
    return route.fulfill({ json: {
      periodo, modoJuego, totalJugadores: 2, historicoEstimado: estimado,
      topJugadores: [
        { posicion: 1, idUsuario: 'a', username: 'Alice', avatarUrl: null, avatarSet: null,
          modoJuego, puntaje: 600, aciertos: 2, totalPreguntas: 2, fechaRegistro: null,
          historicoEstimado: estimado },
        { posicion: 2, idUsuario: 'b', username: 'Bob', avatarUrl: null, avatarSet: null,
          modoJuego, puntaje: 420, aciertos: 1, totalPreguntas: 1, fechaRegistro: null,
          historicoEstimado: false },
      ], posicionUsuarioActual: null,
    } });
  });
  await page.goto(new URL('/ranking', base).toString());
  await page.getByTestId('tab-global').click();
  await expect(page.getByTestId('ranking-estimate-notice')).toContainText('estimado');
  await expect(page.getByTestId('ranking-row')).toHaveCount(2);
  await expect(page.getByTestId('ranking-row').first().getByLabel('total histórico estimado')).toBeVisible();
  await page.getByTestId('filter-rosco').click();
  await expect(page.getByTestId('ranking-mode-notice')).toContainText('sin modo');
});

test('Trivia: última respuesta registra automáticamente y salir no abandona', async ({ page }) => {
  let cierres = 0;
  await page.route('**/api/game/trivia/start**', route => route.fulfill({ json: trivia }));
  await page.route('**/api/game/trivia/responder', route => route.fulfill({ json: {
    esCorrecta: true, opcionCorrecta: 'Sí', puntosBase: 100, bonificacionTiempo: 50,
    puntosTotalesPregunta: 150, nuevoPuntajeAcumulado: 150, siguientePregunta: null, partidaFinalizada: true,
  } }));
  await page.route('**/api/game/trivia/trivia-1/finalizar', route => {
    cierres++;
    return route.fulfill({ json: { ...trivia, estadoPartida: 'ABANDONADA' } });
  });
  await page.goto(new URL('/trivia', base).toString());
  await page.getByTestId('opcion-btn-0').click();
  await expect(page.getByTestId('trivia-feedback')).toBeVisible();
  await expect(page.getByTestId('game-over-overlay')).toHaveCount(0);
  await page.getByTestId('navbar-ranking-link').click();
  await expect(page).toHaveURL(/\/ranking$/);
  expect(cierres).toBe(0);
});

test('Trivia: vencimiento final comunicado registra sin pulsar ver resultados', async ({ page }) => {
  test.setTimeout(45_000);
  let avisoVencimiento = 0;
  let siguientes = 0;
  let cierres = 0;
  await page.route('**/api/game/trivia/start**', route => route.fulfill({ json: trivia }));
  await page.route('**/api/game/trivia/responder', route => {
    if (route.request().postDataJSON().opcionSeleccionada === '') avisoVencimiento++;
    return route.fulfill({ json: {
      esCorrecta: false, opcionCorrecta: 'Sí', puntosBase: 0, bonificacionTiempo: 0,
      puntosTotalesPregunta: 0, nuevoPuntajeAcumulado: 0, siguientePregunta: null, partidaFinalizada: true,
    } });
  });
  await page.route('**/api/game/trivia/trivia-1/siguiente', route => { siguientes++; return route.fulfill({ status: 500 }); });
  await page.route('**/api/game/trivia/trivia-1/finalizar', route => { cierres++; return route.fulfill({ status: 500 }); });
  await page.goto(new URL('/trivia', base).toString());
  await expect(page.getByTestId('trivia-feedback')).toContainText('TIEMPO AGOTADO', { timeout: 30_000 });
  expect(avisoVencimiento).toBe(1);
  await page.getByTestId('navbar-ranking-link').click();
  await expect(page).toHaveURL(/\/ranking$/);
  expect(siguientes).toBe(0);
  expect(cierres).toBe(0);
});

test('Rosco: vencimiento conectado obtiene resultado sin confirmación adicional', async ({ page }) => {
  let consultas = 0;
  let confirmaciones = 0;
  await page.route('**/api/game/rosco/start**', route =>
    route.fulfill({ json: { ...rosco, tiempoRestante: 2, puntaje: 100 } }));
  await page.route('**/api/game/rosco/rosco-1', route => {
    consultas++;
    return route.fulfill({ json: { ...rosco, estadoPartida: 'TIEMPO_AGOTADO', tiempoRestante: 0,
      indiceActual: -1, puntaje: 100 } });
  });
  await page.route('**/api/game/rosco/rosco-1/confirm', route => {
    confirmaciones++;
    return route.fulfill({ status: 500 });
  });
  await page.goto(new URL('/rosco', base).toString());
  await expect(page.getByTestId('game-over-overlay')).toBeVisible({ timeout: 10_000 });
  expect(consultas).toBe(1);
  expect(confirmaciones).toBe(0);
});

for (const modo of ['trivia', 'rosco'] as const) {
  test(`${modo}: error al responder se conserva, pero no se arrastra un aviso al navegar o recargar`, async ({ page }) => {
    await page.route(`**/api/game/${modo}/start**`, route => route.fulfill({
      json: modo === 'trivia' ? trivia : { ...rosco, tiempoRestante: 2, puntaje: 100 },
    }));
    await page.route(modo === 'trivia' ? '**/api/game/trivia/responder' : '**/api/game/rosco/rosco-1',
      route => route.fulfill({ status: 503 }));
    await page.route(`**/api/game/${modo}/${modo === 'trivia' ? 'trivia-1/finalizar' : 'rosco-1/finish'}`,
      route => route.fulfill({ status: 503 }));
    await page.goto(new URL(`/${modo}`, base).toString());
    if (modo === 'trivia') await page.getByTestId('opcion-btn-0').click();
    await expect(page.getByRole('alert')).toContainText('desconocido', { timeout: 10_000 });
    await expect(page.getByTestId('game-over-overlay')).toHaveCount(0);
    if (modo === 'trivia') await expect(page.getByTestId('trivia-score')).toHaveText('0');
    await page.getByTestId('navbar-ranking-link').click();
    await expect(page).toHaveURL(/\/ranking$/);
    await expect(page.getByText(/estado en el servidor es desconocido/i)).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(/estado en el servidor es desconocido/i)).toHaveCount(0);
  });
}

test('Rosco: salir durante la última revelación conserva resultado y no intenta abandonarlo', async ({ page }) => {
  let cierres = 0;
  let confirmaciones = 0;
  await page.route('**/api/game/rosco/start**', route => route.fulfill({ json: rosco }));
  await page.route('**/api/game/rosco/validate', route => route.fulfill({ json: {
    esCorrecta: false, palabraSolucion: 'ABC', puntosOtorgados: 0, nuevoPuntaje: 0,
    nuevoEstado: 'ERRADA', partidaFinalizada: true, tiempoRestante: 89,
  } }));
  await page.route('**/api/game/rosco/rosco-1/confirm', route => {
    confirmaciones++;
    return route.fulfill({ json: { ...rosco, estadoPartida: 'COMPLETADA' } });
  });
  await page.route('**/api/game/rosco/rosco-1/finish', route => {
    cierres++;
    return route.fulfill({ json: { ...rosco, estadoPartida: 'FINALIZADA' } });
  });
  await page.goto(new URL('/rosco', base).toString());
  await page.getByTestId('respuesta-input').fill('NO');
  await page.getByTestId('enviar-btn').click();
  await expect(page.getByTestId('respuesta-correcta-revelada')).toBeVisible();
  await page.getByTestId('navbar-ranking-link').click();
  await expect(page).toHaveURL(/\/ranking$/);
  expect(cierres).toBe(0);
  expect(confirmaciones).toBe(0);
  await expect(page.getByText(/estado en el servidor es desconocido/i)).toHaveCount(0);
});

test('Rosco: una partida completada conserva su puntaje al salir sin doble cierre', async ({ page }) => {
  let confirmaciones = 0;
  let cierres = 0;
  await page.route('**/api/game/rosco/start**', route => route.fulfill({ json: rosco }));
  await page.route('**/api/game/rosco/validate', route => route.fulfill({ json: {
    esCorrecta: true, puntosOtorgados: 100, nuevoPuntaje: 100, nuevoEstado: 'ACERTADA',
    partidaFinalizada: false, tiempoRestante: 89,
  } }));
  await page.route('**/api/game/rosco/rosco-1', route => route.fulfill({ json: {
    ...rosco, estadoPartida: 'COMPLETADA', puntaje: 100, indiceActual: -1,
  } }));
  await page.route('**/api/game/rosco/rosco-1/confirm', route => {
    confirmaciones++;
    return route.fulfill({ json: { ...rosco, estadoPartida: 'COMPLETADA', puntaje: 100, indiceActual: -1 } });
  });
  await page.route('**/api/game/rosco/rosco-1/finish', route => {
    cierres++;
    return route.fulfill({ json: { ...rosco, estadoPartida: 'FINALIZADA', puntaje: 0 } });
  });
  await page.goto(new URL('/rosco', base).toString());
  await page.getByTestId('respuesta-input').fill('ABC');
  await page.getByTestId('enviar-btn').click();
  await expect(page.getByTestId('game-over-overlay')).toBeVisible();
  await expect(page.getByTestId('summary-final-score')).toContainText('100');
  await page.getByTestId('summary-ranking-btn').click();
  await expect(page).toHaveURL(/\/ranking$/);
  expect(cierres).toBe(0);
  expect(confirmaciones).toBe(0);
});

for (const modo of ['trivia', 'rosco'] as const) {
  test(`${modo}: no atribuye un cierre a una identidad sin sub tras recargar`, async ({ page }) => {
    let cierres = 0;
    const errores: string[] = [];
    page.on('console', message => {
      if (message.type() === 'error') errores.push(message.text());
    });
    await page.route(`**/api/game/${modo}/start**`, route => route.fulfill({ json: modo === 'trivia' ? trivia : rosco }));
    await page.route(`**/api/game/${modo}/${modo === 'trivia' ? 'trivia-1/finalizar' : 'rosco-1/finish'}`, route => {
      cierres++;
      return route.fulfill({ json: {
        ...(modo === 'trivia' ? trivia : rosco), estadoPartida: 'FINALIZADA',
      } });
    });
    await page.goto(new URL(`/${modo}`, base).toString());
    await expect(page.getByTestId(modo === 'trivia' ? 'pregunta-enunciado' : 'definicion-texto')).toBeVisible();
    await page.getByTestId('navbar-ranking-link').click();
    await expect(page).toHaveURL(/\/ranking$/);
    await expect.poll(() => errores.some(text => text.includes('no se pudo verificar el sub propietario'))).toBe(true);
    expect(cierres).toBe(0);
    expect(await page.evaluate(() => sessionStorage.getItem('dacs.pending-game-closures'))).toBeNull();
    await page.reload();
    await expect(page).toHaveURL(/\/ranking$/);
    expect(cierres).toBe(0);
    await expect(page.getByText(/estado en el servidor es desconocido|sin confirmar el abandono/i)).toHaveCount(0);
  });
}
