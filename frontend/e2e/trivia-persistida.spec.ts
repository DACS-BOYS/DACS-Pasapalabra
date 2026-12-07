import { expect, test } from '@playwright/test';

const appBaseUrl = process.env['PLAYWRIGHT_BASE_URL'] ?? 'http://127.0.0.1:4200';

test('Trivia usa respuestas confirmadas por servidor simulado y no publica puntajes de cliente', async ({ page }) => {
  const origin = new URL(appBaseUrl).origin;
  await page.route('**/*', async route => {
    if (new URL(route.request().url()).origin !== origin) await route.fulfill({ status: 204 });
    else await route.continue();
  });
  await page.route('**/auth/**', async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/3p-cookies/step1.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<script>parent.postMessage("supported", "*")</script>' });
      return;
    }
    const redirect = url.searchParams.get('redirect_uri');
    if (!redirect) { await route.fulfill({ status: 404 }); return; }
    const callback = new URL(redirect);
    callback.hash = new URLSearchParams({ error: 'login_required', state: url.searchParams.get('state') ?? '' }).toString();
    await route.fulfill({ status: 302, headers: { location: callback.toString() } });
  });
  const pregunta = {
    idPregunta: 'q1', numero: 1, totalPreguntas: 1, categoria: 'CIENCIA', dificultad: 'FACIL',
    enunciado: 'Pregunta simulada', opciones: ['Sí', 'No', 'A', 'B'], tiempoLimite: 20,
  };
  await page.route('**/api/game/trivia/start**', route => route.fulfill({ json: {
    idPartida: 'p1', categoria: 'CIENCIA', dificultad: 'FACIL', puntaje: 0,
    preguntaActual: pregunta, estadoPartida: 'EN_PROGRESO', totalPreguntas: 1,
    preguntasAcertadas: 0, preguntasErradas: 0, preguntas: [pregunta],
  } }));
  let respuesta: Record<string, unknown> | undefined;
  await page.route('**/api/game/trivia/responder', route => {
    respuesta = route.request().postDataJSON();
    return route.fulfill({ json: {
      esCorrecta: true, opcionCorrecta: 'Sí', puntosBase: 100, bonificacionTiempo: 50,
      puntosTotalesPregunta: 150, nuevoPuntajeAcumulado: 150, siguientePregunta: null,
      partidaFinalizada: true,
    } });
  });
  let confirmaciones = 0;
  await page.route('**/api/game/trivia/p1/siguiente', route => {
    confirmaciones++;
    return route.fulfill({ json: {
      idPartida: 'p1', categoria: 'CIENCIA', dificultad: 'FACIL', puntaje: 150,
      preguntaActual: null, estadoPartida: 'COMPLETADA', totalPreguntas: 1,
      preguntasAcertadas: 1, preguntasErradas: 0, preguntas: [pregunta],
    } });
  });
  let postsPerfil = 0;
  let cierres = 0;
  await page.route('**/api/game/trivia/p1/finalizar', route => {
    cierres++;
    return route.fulfill({ status: 503 });
  });
  await page.route('**/api/player/result**', route => { postsPerfil++; return route.fulfill({ status: 410 }); });
  await page.goto(new URL('/trivia', appBaseUrl).toString());
  await expect(page.getByTestId('pregunta-enunciado')).toContainText('Pregunta simulada');
  await page.getByTestId('opcion-btn-0').click();
  await expect(page.getByTestId('trivia-feedback')).toContainText('CORRECTA');
  await expect(page.getByTestId('trivia-score')).toContainText('150');
  expect(respuesta?.['idPartida']).toBe('p1');
  expect(respuesta?.['idPregunta']).toBe('q1');
  await page.getByTestId('siguiente-pregunta-btn').click();
  await expect(page.getByTestId('game-over-overlay')).toBeVisible();
  expect(confirmaciones).toBe(0);
  await page.getByTestId('summary-ranking-btn').click();
  await expect(page).toHaveURL(/\/ranking$/);
  expect(cierres).toBe(0);
  expect(postsPerfil).toBe(0);
});
