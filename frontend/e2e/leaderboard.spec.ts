import { test, expect, Page } from '@playwright/test';

test.describe.serial('Leaderboard y resumen (ranking simulado; Keycloak externo)', () => {
  test.skip(
    !process.env['PLAYWRIGHT_BASE_URL']
      || !process.env['PLAYWRIGHT_E2E_USERNAME']
      || !process.env['PLAYWRIGHT_E2E_PASSWORD'],
    'La suite integrada requiere URL y credenciales de Keycloak provistas por entorno.',
  );
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
    await page.route('**/api/ranking/top**', async (route) => {
      const url = new URL(route.request().url());
      const periodo = url.searchParams.get('periodo') ?? 'SEMANAL';
      const modo = url.searchParams.get('modo') ?? 'TODOS';
      const nombres = ['AlexPixel', 'CyberQueen', 'FrankyRetro', 'Prueba4', 'Prueba5',
        'Prueba6', 'Prueba7', 'Prueba8', 'Prueba9', 'Prueba10'];
      const puntajes = [2450, 2200, 1980, 1850, 1720, 1600, 1490, 1380, 1270, 1150];
      const entry = (username: string, index: number, puntaje: number) => ({
        posicion: index + 1, idUsuario: `test-${index}`, username,
        avatarUrl: `https://robohash.dark-gaming.com/${username}?set=set${index % 4 + 1}`,
        avatarSet: `set${index % 4 + 1}`, modoJuego: modo === 'TODOS' ? 'ROSCO' : modo,
        puntaje, aciertos: 1, totalPreguntas: 1, fechaRegistro: '2026-01-01T00:00:00Z',
      });
      await route.fulfill({ json: {
        periodo, modoJuego: modo, totalJugadores: 10,
        topJugadores: nombres.map((nombre, i) =>
          entry(nombre, i, periodo === 'GLOBAL' ? Math.round(puntajes[i] * 1.8) : puntajes[i])),
        posicionUsuarioActual: entry(process.env['PLAYWRIGHT_E2E_USERNAME']!, 6, 1540),
      } });
    });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. Debe navegar al Leaderboard desde el Navbar y validar la URL /ranking', async () => {
    // 1. Ir a la raíz del juego
    await page.goto('/');

    // 2. Verificar enlace RANKING en el Navbar
    const navbarRankingLink = page.getByTestId('navbar-ranking-link');
    await expect(navbarRankingLink).toBeVisible();
    await expect(navbarRankingLink).toContainText('RANKING');

    // 3. Hacer clic y verificar navegación hacia /ranking
    await navbarRankingLink.click();
    await page.waitForURL('**/ranking');
    expect(page.url()).toContain('/ranking');

    // 4. Verificar encabezado arcade y título del Leaderboard
    const title = page.locator('.leaderboard-title');
    await expect(title).toBeVisible();
    await expect(title).toContainText('TABLA DE POSICIONES ARCADE');
  });

  test('2. Debe renderizar correctamente el podio Top 3 Visual (Oro, Plata, Bronce) con avatares visibles', async () => {
    // 1. Podio 1 (Oro - Campeón)
    const podium1 = page.getByTestId('podium-1');
    await expect(podium1).toBeVisible();
    await expect(podium1).toContainText('1º LUGAR');
    await expect(podium1).toContainText('AlexPixel');
    await expect(podium1).toContainText('2450');

    const avatar1 = podium1.locator('.podium-avatar-img');
    await expect(avatar1).toBeVisible();
    const src1 = await avatar1.getAttribute('src');
    expect(src1).toContain('https://robohash.dark-gaming.com/AlexPixel');

    // 2. Podio 2 (Plata)
    const podium2 = page.getByTestId('podium-2');
    await expect(podium2).toBeVisible();
    await expect(podium2).toContainText('2º LUGAR');
    await expect(podium2).toContainText('CyberQueen');
    await expect(podium2).toContainText('2200');

    const avatar2 = podium2.locator('.podium-avatar-img');
    await expect(avatar2).toBeVisible();
    const src2 = await avatar2.getAttribute('src');
    expect(src2).toContain('https://robohash.dark-gaming.com/CyberQueen');

    // 3. Podio 3 (Bronce)
    const podium3 = page.getByTestId('podium-3');
    await expect(podium3).toBeVisible();
    await expect(podium3).toContainText('3º LUGAR');
    await expect(podium3).toContainText('FrankyRetro');
    await expect(podium3).toContainText('1980');

    const avatar3 = podium3.locator('.podium-avatar-img');
    await expect(avatar3).toBeVisible();
    const src3 = await avatar3.getAttribute('src');
    expect(src3).toContain('https://robohash.dark-gaming.com/FrankyRetro');
  });

  test('3. Debe conmutar interactivamente entre pestañas Semanal y Global actualizando la vista', async () => {
    const tabSemanal = page.getByTestId('tab-semanal');
    const tabGlobal = page.getByTestId('tab-global');

    // Estado inicial: Semanal activo
    await expect(tabSemanal).toBeVisible();
    await expect(tabSemanal).toHaveClass(/tab-active/);

    // Cambiar a Global
    await tabGlobal.click();
    await expect(tabGlobal).toHaveClass(/tab-active/);
    await expect(tabSemanal).not.toHaveClass(/tab-active/);

    // Los puntajes globales se actualizan a un valor mayor (+1500 / 1.8x)
    const podium1 = page.getByTestId('podium-1');
    await expect(podium1).toContainText('4410');

    // Volver a Semanal
    await tabSemanal.click();
    await expect(tabSemanal).toHaveClass(/tab-active/);
    await expect(tabGlobal).not.toHaveClass(/tab-active/);
    await expect(podium1).toContainText('2450');
  });

  test('4. Debe conmutar interactivamente entre filtros de modalidad (Todos, Rosco, Trivia)', async () => {
    const filterTodos = page.getByTestId('filter-todos');
    const filterRosco = page.getByTestId('filter-rosco');
    const filterTrivia = page.getByTestId('filter-trivia');

    await expect(filterTodos).toHaveClass(/filter-active/);

    // 1. Filtrar por Rosco
    await filterRosco.click();
    await expect(filterRosco).toHaveClass(/filter-active/);
    await expect(filterTodos).not.toHaveClass(/filter-active/);

    const roscoRows = page.getByTestId('ranking-row');
    await expect(roscoRows).toHaveCount(10);
    for (let i = 0; i < 3; i++) {
      await expect(roscoRows.nth(i).locator('.td-modo')).toContainText('ROSCO');
    }

    // 2. Filtrar por Trivia
    await filterTrivia.click();
    await expect(filterTrivia).toHaveClass(/filter-active/);
    await expect(filterRosco).not.toHaveClass(/filter-active/);

    const triviaRows = page.getByTestId('ranking-row');
    await expect(triviaRows).toHaveCount(10);
    for (let i = 0; i < 3; i++) {
      await expect(triviaRows.nth(i).locator('.td-modo')).toContainText('TRIVIA');
    }

    // 3. Volver a Todos
    await filterTodos.click();
    await expect(filterTodos).toHaveClass(/filter-active/);
  });

  test('5. Debe verificar la tarjeta personal TU POSICIÓN con datos del usuario', async () => {
    const currentUserCard = page.getByTestId('current-user-rank');
    await expect(currentUserCard).toBeVisible();

    await expect(currentUserCard.locator('.rank-number')).toContainText('#7');
    await expect(currentUserCard.locator('.user-alias'))
      .toContainText(process.env['PLAYWRIGHT_E2E_USERNAME']!);
    await expect(currentUserCard.locator('.score-big-number')).toContainText('1540');

    const avatar = currentUserCard.locator('.user-avatar-img');
    await expect(avatar).toBeVisible();
    const avatarSrc = await avatar.getAttribute('src');
    expect(avatarSrc).toContain('robohash.dark-gaming.com');
  });

  test('6. Debe verificar los botones de acción inferior y navegar al Lobby y Trivia', async () => {
    // 1. Volver al Lobby
    const backLobbyBtn = page.getByTestId('back-lobby-btn');
    await expect(backLobbyBtn).toBeVisible();
    await backLobbyBtn.click();

    await page.waitForURL((url) => url.pathname === '/');

    // 2. Volver a Ranking desde Navbar
    const navbarRankingLink = page.getByTestId('navbar-ranking-link');
    await navbarRankingLink.click();
    await page.waitForURL('**/ranking');

    // 3. Botón JUGAR TRIVIA
    const playTriviaBtn = page.getByTestId('play-trivia-btn');
    await expect(playTriviaBtn).toBeVisible();
    await playTriviaBtn.click();

    await page.waitForURL('**/trivia');
    expect(page.url()).toContain('/trivia');
  });

  test('7. Debe completar una partida de Trivia, verificar el Game Summary y hacer clic en VER TABLA DE POSICIONES hacia /ranking', async () => {
    // Asegurar que estamos en Trivia
    if (!page.url().includes('/trivia')) {
      await page.goto('/trivia');
      await page.waitForURL('**/trivia');
    }

    const siguienteBtn = page.getByTestId('siguiente-pregunta-btn');

    // Responder las 5 preguntas para llegar al resumen
    for (let p = 1; p <= 5; p++) {
      // Elegir la primera opción disponible
      const primeraOpcion = page.getByTestId('opcion-btn-0');
      await expect(primeraOpcion).toBeVisible();
      await primeraOpcion.click();

      // Avanzar a la siguiente pregunta
      await expect(siguienteBtn).toBeVisible();
      await siguienteBtn.click();
    }

    // Modal de Game Over / Resumen de Partida visible
    const gameOverOverlay = page.getByTestId('game-over-overlay');
    await expect(gameOverOverlay).toBeVisible();

    // Verificación de elementos del GameSummaryComponent
    const gameSummaryCard = page.getByTestId('game-summary-card');
    await expect(gameSummaryCard).toBeVisible();

    const title = page.getByTestId('game-over-title');
    await expect(title).toBeVisible();
    await expect(title).toContainText('TRIVIA COMPLETADA');

    const rangoBadge = page.getByTestId('summary-rango-badge');
    await expect(rangoBadge).toBeVisible();

    const stats = page.getByTestId('summary-stats');
    await expect(stats).toBeVisible();

    const replayBtn = page.getByTestId('summary-replay-btn');
    await expect(replayBtn).toBeVisible();

    const lobbyBtn = page.getByTestId('summary-lobby-btn');
    await expect(lobbyBtn).toBeVisible();

    const rankingBtn = page.getByTestId('summary-ranking-btn');
    await expect(rankingBtn).toBeVisible();
    await expect(rankingBtn).toContainText('VER TABLA DE POSICIONES');

    // Hacer clic en 'VER TABLA DE POSICIONES'
    await rankingBtn.click();

    // Confirmar navegación exitosa a /ranking
    await page.waitForURL('**/ranking');
    expect(page.url()).toContain('/ranking');
    await expect(page.getByTestId('podium-1')).toBeVisible();
  });
});
