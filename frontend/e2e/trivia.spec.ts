import { test, expect, Page } from '@playwright/test';
import '@angular/compiler';
import { BANCO_PREGUNTAS_TRIVIA } from '../src/app/core/services/trivia.service';

const e2eUsername = process.env['PLAYWRIGHT_E2E_USERNAME'];
const e2ePassword = process.env['PLAYWRIGHT_E2E_PASSWORD'];

test.describe.serial('Pantalla de Trivia - Keycloak externo y partida simulada', () => {
  test.skip(
    !process.env['PLAYWRIGHT_BASE_URL'] || !e2eUsername || !e2ePassword,
    'La suite integrada requiere URL y credenciales de Keycloak provistas por entorno.',
  );
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
    const preguntas = BANCO_PREGUNTAS_TRIVIA.slice(0, 5);
    let indice = 0;
    let puntaje = 0;
    let aciertos = 0;
    let errores = 0;
    const pregunta = (i: number) => ({
      idPregunta: preguntas[i].idPregunta, numero: i + 1, totalPreguntas: 5,
      categoria: preguntas[i].categoria, dificultad: preguntas[i].dificultad,
      enunciado: preguntas[i].enunciado,
      opciones: [preguntas[i].opcionCorrecta, ...preguntas[i].distractores], tiempoLimite: 20,
    });
    const partida = () => ({
      idPartida: 'trivia-e2e', categoria: 'CIENCIA', dificultad: 'FACIL', puntaje,
      preguntaActual: pregunta(indice), estadoPartida: 'EN_PROGRESO', totalPreguntas: 5,
      preguntasAcertadas: aciertos, preguntasErradas: errores, preguntas: preguntas.map((_, i) => pregunta(i)),
    });
    await page.route('**/api/game/trivia/start**', route => {
      indice = 0; puntaje = 0; aciertos = 0; errores = 0;
      return route.fulfill({ json: partida() });
    });
    await page.route('**/api/game/trivia/responder', route => {
      const request = route.request().postDataJSON() as { opcionSeleccionada: string };
      const correcta = request.opcionSeleccionada === preguntas[indice].opcionCorrecta;
      if (correcta) { aciertos++; puntaje += 150; } else errores++;
      return route.fulfill({ json: {
        esCorrecta: correcta, opcionCorrecta: preguntas[indice].opcionCorrecta,
        puntosBase: correcta ? 100 : 0, bonificacionTiempo: correcta ? 50 : 0,
        puntosTotalesPregunta: correcta ? 150 : 0, nuevoPuntajeAcumulado: puntaje,
        siguientePregunta: indice < 4 ? pregunta(indice + 1) : null, partidaFinalizada: indice === 4,
      } });
    });
    await page.route('**/api/game/trivia/*/siguiente', route => {
      if (indice === 4) return route.fulfill({ json: { ...partida(), estadoPartida: 'COMPLETADA', preguntaActual: null } });
      indice++;
      return route.fulfill({ json: partida() });
    });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. Debe navegar desde el Lobby hasta la pantalla de Trivia (/trivia) tras autenticación', async () => {
    // 1. Navegar a la raíz del juego
    await page.goto('/');

    // 2. Si se encuentra en modo Kiosk, autenticarse con Keycloak SSO
    const kioskLoginBtn = page.getByTestId('kiosk-login-btn');
    if (await kioskLoginBtn.isVisible()) {
      await kioskLoginBtn.click();
      await page.waitForURL(/.*\/auth\/realms\/pasapalabra\/protocol\/openid-connect\/auth.*/);
      await page.fill('#username', e2eUsername!);
      await page.fill('#password', e2ePassword!);
      await page.click('#kc-login');
      await page.waitForURL((url) => url.pathname === '/');
    }

    // 3. Confirmar que estamos en el dashboard con la tarjeta de Trivia visible
    const playTriviaBtn = page.getByTestId('play-trivia-btn');
    await expect(playTriviaBtn).toBeVisible();

    // 4. Hacer clic en "JUGAR TRIVIA" y verificar transición a /trivia
    await playTriviaBtn.click();
    await page.waitForURL('**/trivia');
    expect(page.url()).toContain('/trivia');
  });

  test('2. Debe renderizar el tablero CRT, badges, contador de preguntas y 4 opciones arcade', async () => {
    // 1. Badges de categoría y dificultad
    const catBadge = page.getByTestId('categoria-badge');
    await expect(catBadge).toBeVisible();

    const difBadge = page.getByTestId('dificultad-badge');
    await expect(difBadge).toBeVisible();

    // 2. Contador de pregunta
    const contador = page.getByTestId('pregunta-contador');
    await expect(contador).toBeVisible();
    await expect(contador).toContainText('PREGUNTA 1 DE 5');

    // 3. Enunciado de la pregunta
    const enunciado = page.getByTestId('pregunta-enunciado');
    await expect(enunciado).toBeVisible();
    const textoEnunciado = await enunciado.innerText();
    expect(textoEnunciado.trim().length).toBeGreaterThan(10);

    // 4. Exactamente 4 opciones múltiples interactivas
    const opciones = page.locator('.opcion-btn');
    await expect(opciones).toHaveCount(4);

    // 5. Verificar presencia de prefijos [A], [B], [C], [D]
    for (let i = 0; i < 4; i++) {
      const btn = page.getByTestId(`opcion-btn-${i}`);
      await expect(btn).toBeVisible();
      const prefijo = btn.locator('.opcion-letra-prefijo');
      await expect(prefijo).toBeVisible();
    }
  });

  test('3. Debe verificar el temporizador digital corriendo en 20s y barra de progreso regresiva', async () => {
    const timerEl = page.getByTestId('trivia-timer');
    await expect(timerEl).toBeVisible();

    const t1Text = await timerEl.innerText();
    const t1 = parseInt(t1Text.trim(), 10);
    expect(t1).toBeGreaterThan(0);
    expect(t1).toBeLessThanOrEqual(20);

    const progressBar = page.locator('.timer-progress-bar');
    await expect(progressBar).toBeVisible();

    // Esperar decremento de tiempo
    await page.waitForTimeout(1500);
    const t2Text = await timerEl.innerText();
    const t2 = parseInt(t2Text.trim(), 10);
    expect(t2).toBeLessThan(t1);
  });

  test('4. Debe responder una pregunta correcta, verificar feedback verde y bonificación de velocidad', async () => {
    // Identificar la pregunta actual en pantalla
    const enunciadoEl = page.getByTestId('pregunta-enunciado');
    const enunciadoTexto = (await enunciadoEl.innerText()).trim();

    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.enunciado === enunciadoTexto);
    expect(itemBanco).toBeDefined();
    const correcta = itemBanco!.opcionCorrecta;

    // Buscar y presionar el botón con la respuesta correcta
    const btnCorrecto = page.locator('.opcion-btn', { hasText: correcta });
    await expect(btnCorrecto).toBeVisible();
    await btnCorrecto.click();

    // 1. Debe resaltar en verde (.opcion-correcta)
    await expect(btnCorrecto).toHaveClass(/opcion-correcta/);

    // 2. Feedback banner visible con puntos y bonificación
    const feedbackBanner = page.getByTestId('trivia-feedback');
    await expect(feedbackBanner).toBeVisible();
    await expect(feedbackBanner).toContainText('CORRECTA');
    await expect(feedbackBanner).toContainText('100 BASE');

    // 3. Score actualizado en la barra superior (> 100 PTS)
    const scoreBadge = page.getByTestId('trivia-score');
    await expect(scoreBadge).toBeVisible();
    const scoreNum = parseInt((await scoreBadge.innerText()).trim(), 10);
    expect(scoreNum).toBeGreaterThanOrEqual(100);

    // 4. Botón de avanzar disponible
    const siguienteBtn = page.getByTestId('siguiente-pregunta-btn');
    await expect(siguienteBtn).toBeVisible();
    await expect(siguienteBtn).toBeEnabled();
  });

  test('5. Debe avanzar a la pregunta 2 y responder una opción incorrecta con feedback rojo', async () => {
    // Avanzar a la siguiente pregunta
    const siguienteBtn = page.getByTestId('siguiente-pregunta-btn');
    await siguienteBtn.click();

    // Verificar que estamos en la Pregunta 2 de 5
    const contador = page.getByTestId('pregunta-contador');
    await expect(contador).toContainText('PREGUNTA 2 DE 5');

    // Identificar pregunta 2
    const enunciadoEl = page.getByTestId('pregunta-enunciado');
    const enunciadoTexto = (await enunciadoEl.innerText()).trim();
    const itemBanco = BANCO_PREGUNTAS_TRIVIA.find((b) => b.enunciado === enunciadoTexto);
    expect(itemBanco).toBeDefined();

    const incorrecta = itemBanco!.distractores[0];
    const correcta = itemBanco!.opcionCorrecta;

    const scoreBadge = page.getByTestId('trivia-score');
    const scoreAntes = parseInt((await scoreBadge.innerText()).trim(), 10);

    // Presionar opción incorrecta
    const btnIncorrecto = page.locator('.opcion-btn', { hasText: incorrecta });
    await expect(btnIncorrecto).toBeVisible();
    await btnIncorrecto.click();

    // 1. Botón seleccionado se resalta en rojo (.opcion-incorrecta)
    await expect(btnIncorrecto).toHaveClass(/opcion-incorrecta/);

    // 2. La opción correcta se revela en verde (.opcion-correcta)
    const btnCorrecto = page.locator('.opcion-btn', { hasText: correcta });
    await expect(btnCorrecto).toHaveClass(/opcion-correcta/);

    // 3. Feedback banner indica INCORRECTA
    const feedbackBanner = page.getByTestId('trivia-feedback');
    await expect(feedbackBanner).toBeVisible();
    await expect(feedbackBanner).toContainText('INCORRECTA');

    // 4. El puntaje no se incrementa
    const scoreDespues = parseInt((await scoreBadge.innerText()).trim(), 10);
    expect(scoreDespues).toBe(scoreAntes);
  });

  test('6. Debe completar la partida y verificar la modal de Game Over con puntaje final y retorno al Lobby', async () => {
    const siguienteBtn = page.getByTestId('siguiente-pregunta-btn');

    // Completar preguntas 3, 4 y 5
    for (let p = 3; p <= 5; p++) {
      await siguienteBtn.click();
      await expect(page.getByTestId('pregunta-contador')).toContainText(`PREGUNTA ${p} DE 5`);

      // Responder con la primera opción disponible
      const primeraOpcion = page.getByTestId('opcion-btn-0');
      await expect(primeraOpcion).toBeVisible();
      await primeraOpcion.click();

      // Esperar que el botón de avanzar/finalizar esté listo
      await expect(siguienteBtn).toBeVisible();
    }

    // Hacer clic en "VER RESULTADOS" tras responder la 5ta pregunta
    await siguienteBtn.click();

    // 1. Modal / Overlay de Game Over visible
    const gameOverOverlay = page.getByTestId('game-over-overlay');
    await expect(gameOverOverlay).toBeVisible();

    const gameOverTitle = page.getByTestId('game-over-title');
    await expect(gameOverTitle).toBeVisible();
    await expect(gameOverTitle).toContainText('TRIVIA COMPLETADA');

    // 2. Puntaje final y resumen de estadísticas
    const finalScore = page.getByTestId('summary-final-score');
    await expect(finalScore).toBeVisible();
    await expect(finalScore).toContainText('PTS');

    const statsResumen = page.getByTestId('summary-stats');
    await expect(statsResumen).toBeVisible();

    // 3. Botón de reiniciar partida
    const reiniciarBtn = page.getByTestId('summary-replay-btn');
    await expect(reiniciarBtn).toBeVisible();

    // 4. Botón de volver al Lobby
    const volverLobbyBtn = page.getByTestId('summary-lobby-btn');
    await expect(volverLobbyBtn).toBeVisible();
    await volverLobbyBtn.click();

    // 5. Confirmar retorno exitoso al Lobby
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.getByTestId('dashboard-section')).toBeVisible();
  });
});
