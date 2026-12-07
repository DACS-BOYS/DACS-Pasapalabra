import { test, expect, Page } from '@playwright/test';

const e2eUsername = process.env['PLAYWRIGHT_E2E_USERNAME'];
const e2ePassword = process.env['PLAYWRIGHT_E2E_PASSWORD'];
const encodedE2eUsername = encodeURIComponent(e2eUsername ?? '');
let profileStatus = 200;
let holdProfileResponse = false;
let releaseProfileResponse: (() => void) | undefined;
let avatarSet = 'set1';

test.describe.serial('Lobby y Perfil de Usuario - Suite E2E Completa con Keycloak SSO', () => {
  test.skip(
    !process.env['PLAYWRIGHT_BASE_URL'] || !e2eUsername || !e2ePassword,
    'La suite integrada requiere URL y credenciales de Keycloak provistas por entorno.',
  );
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    // Contexto único para mantener la sesión activa a lo largo de todo el flujo
    const context = await browser.newContext({
      locale: 'es-AR',
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
    await page.route('**/api/player/avatar', route => {
      avatarSet = route.request().postDataJSON().avatarSet;
      return route.fulfill({ json: { username: e2eUsername, avatarSet } });
    });
    // El perfil y el ranking de esta suite son fixtures HTTP; Keycloak es externo.
    await page.route('**/api/ranking/top**', async (route) => {
      const nombres = ['CyberChampion', 'PixelMaster', 'RetroQueen'];
      await route.fulfill({ json: {
        periodo: 'SEMANAL', modoJuego: 'TODOS', totalJugadores: 3,
        topJugadores: nombres.map((username, index) => ({
          posicion: index + 1, idUsuario: `test-${index}`, username,
          avatarUrl: '', avatarSet: 'set1', modoJuego: 'ROSCO', puntaje: 100 - index,
          aciertos: 1, totalPreguntas: 1, fechaRegistro: '2026-01-01T00:00:00Z',
        })),
        posicionUsuarioActual: {
          posicion: 3, idUsuario: 'e2e-keycloak-subject', username: e2eUsername ?? 'e2e-player',
          avatarUrl: '', avatarSet: 'set1', modoJuego: 'TODOS', puntaje: 100,
          aciertos: 1, totalPreguntas: 1, fechaRegistro: '2026-01-01T00:00:00Z',
        },
      } });
    });
    await page.route('**/api/game/banks/regenerate', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          roscoSource: 'API',
          triviaSource: 'API',
          rosco: [
            { letra: 'A', palabra: 'arbol', definicion: 'Planta perenne de tronco leñoso.' },
          ],
          trivia: [
            {
              idPregunta: 'API-1',
              categoria: 'CIENCIA',
              dificultad: 'FACIL',
              enunciado: '¿Qué planeta es conocido como el planeta rojo?',
              opcionCorrecta: 'Marte',
              distractores: ['Venus', 'Júpiter', 'Saturno'],
            },
          ],
        }),
      });
    });
    await page.route('**/api/player/profile', async (route) => {
      if (holdProfileResponse) {
        await new Promise<void>((resolve) => {
          releaseProfileResponse = resolve;
        });
      }

      await route.fulfill({
        status: profileStatus,
        contentType: 'application/json',
        body:
          profileStatus === 200
            ? JSON.stringify({
                idUsuario: 'e2e-keycloak-subject',
                username: e2eUsername ?? 'e2e-player',
                avatarSet,
                email: 'e2e-player@example.test',
                roles: ['ROLE_USER'],
                stats: {
                  partidasJugadas: 14,
                  partidasGanadas: 9,
                  puntajeAcumulado: 1540,
                  posicionRankingSemanal: 3,
                  posicionRankingGlobal: 12,
                },
              })
            : '',
      });
    });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. Debe renderizar correctamente la pantalla de Lobby en modo Kiosk (No Autenticado)', async () => {
    await page.goto('/');

    // 1. Ticker Marquee superior animado
    const marquee = page.locator('.marquee-wrapper');
    await expect(marquee).toBeVisible();
    await expect(marquee).toContainText('PASAPALABRA.BET - MODO ARCADE - TEMPORADA 2026');

    // 2. Barra de navegación con logo y botón de inicio de sesión
    const brandTitle = page.locator('.brand-title');
    await expect(brandTitle).toBeVisible();
    await expect(brandTitle).toContainText('PASAPALABRA');
    await expect(page.locator('.brand-version')).toHaveText('v0.1');

    const navbarLoginBtn = page.getByTestId('login-btn');
    await expect(navbarLoginBtn).toBeVisible();
    await expect(navbarLoginBtn).toHaveText('INICIAR SESIÓN');

    // 3. Kiosk Hero Card y presentación retro
    const kioskSection = page.getByTestId('kiosk-section');
    await expect(kioskSection).toBeVisible();
    await expect(page.locator('.arcade-screen-title')).toHaveText('ARCADE STATION #01');
    await expect(page.locator('.title-retro')).toHaveText('PASAPALABRA');
    await expect(page.locator('.title-subtitle')).toHaveText('ARCADE EDITION');

    // 4. Modos de juego de presentación (Rosco y Trivia)
    const previewCards = page.locator('.mode-preview-card');
    await expect(previewCards).toHaveCount(2);
    await expect(previewCards.nth(0)).toContainText('EL ROSCO');
    await expect(previewCards.nth(1)).toContainText('TRIVIA CLÁSICA');

    // 5. Botón de acción principal Insert Coin
    const insertCoinBtn = page.getByTestId('kiosk-login-btn');
    await expect(insertCoinBtn).toBeVisible();
    await expect(insertCoinBtn).toContainText('INSERT COIN / INICIAR SESIÓN');
  });

  test('2. Debe autenticarse contra Keycloak SSO y mostrar el Dashboard de Jugador con estadísticas y podium', async () => {
    // 1. Iniciar flujo desde el botón Insert Coin
    const insertCoinBtn = page.getByTestId('kiosk-login-btn');
    await insertCoinBtn.click();

    // 2. Esperar redirección al servidor Keycloak
    await page.waitForURL(/.*\/auth\/realms\/pasapalabra\/protocol\/openid-connect\/auth.*/);
    await expect(page.locator('#username')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();

    // 3. Completar credenciales provistas por el entorno
    await page.fill('#username', e2eUsername!);
    await page.fill('#password', e2ePassword!);
    await page.click('#kc-login');

    // 4. Esperar redirección de vuelta a la app autenticada
    await page.waitForURL((url) => url.pathname === '/');

    // 5. Verificar barra superior en estado autenticado
    const userSessionBar = page.getByTestId('user-session-bar');
    await expect(userSessionBar).toBeVisible();
    await expect(page.getByTestId('navbar-username')).toHaveText(e2eUsername!);
    await expect(page.getByTestId('navbar-role')).toContainText('JUGADOR');
    await expect(page.getByTestId('logout-btn')).toBeVisible();

    const navbarAvatar = page.getByTestId('navbar-avatar');
    await expect(navbarAvatar).toBeVisible();
    const navAvatarSrc = await navbarAvatar.getAttribute('src');
    expect(navAvatarSrc).toContain(`https://robohash.dark-gaming.com/${encodedE2eUsername}`);

    // 6. Verificar que la vista cambió a Dashboard de Jugador
    await expect(page.getByTestId('dashboard-section')).toBeVisible();
    await expect(page.getByTestId('kiosk-section')).not.toBeVisible();

    // 7. Tarjeta de perfil y avatar grande procedural
    const profileAvatar = page.getByTestId('profile-avatar-img');
    await expect(profileAvatar).toBeVisible();
    const avatarSrc = await profileAvatar.getAttribute('src');
    expect(avatarSrc).toContain(`https://robohash.dark-gaming.com/${encodedE2eUsername}?set=set1`);

    await expect(page.getByTestId('profile-username')).toHaveText(e2eUsername!);
    await expect(page.getByTestId('profile-role')).toHaveText('JUGADOR REGISTRADO');

    // 8. Estadísticas del jugador
    await expect(page.getByTestId('stat-partidas')).toHaveText('14');
    await expect(page.getByTestId('stat-victorias')).toHaveText('9');
    await expect(page.getByTestId('stat-winrate')).toHaveText('64%');
    await expect(page.getByTestId('stat-puntos')).toHaveText('1540');
    await expect(page.getByTestId('stat-ranking')).toHaveText('#3');

    // 9. Modos de juego interactivos
    await expect(page.getByTestId('mode-card-rosco')).toBeVisible();
    await expect(page.getByTestId('play-rosco-btn')).toBeVisible();
    await expect(page.getByTestId('mode-card-trivia')).toBeVisible();
    await expect(page.getByTestId('play-trivia-btn')).toBeVisible();

    // 10. Tabla semanal de High Scores
    const highScoresCard = page.getByTestId('high-scores-card');
    await expect(highScoresCard).toBeVisible();
    const scoreItems = page.locator('.high-score-item');
    await expect(scoreItems).toHaveCount(3);
    await expect(scoreItems.nth(0)).toContainText('CyberChampion');
    await expect(scoreItems.nth(1)).toContainText('PixelMaster');
    await expect(scoreItems.nth(2)).toContainText('RetroQueen');
  });

  test('3. Debe conmutar dinámicamente entre los 4 sets de avatar de RoboHash y actualizar la imagen en tiempo real', async () => {
    const profileAvatar = page.getByTestId('profile-avatar-img');
    await expect(profileAvatar).toBeVisible();

    // 1. Cambiar a Set 2: Monstruos
    const set2Btn = page.getByTestId('avatar-set-set2');
    await set2Btn.click();
    await expect(set2Btn).toHaveClass(/active-set/);
    await expect(profileAvatar).toHaveAttribute('src', /.*set=set2/);
    await expect(page.getByTestId('navbar-avatar')).toHaveAttribute('src', /.*set=set2/);

    // 2. Cambiar a Set 3: Aliens / Disembodied Heads
    const set3Btn = page.getByTestId('avatar-set-set3');
    await set3Btn.click();
    await expect(set3Btn).toHaveClass(/active-set/);
    await expect(profileAvatar).toHaveAttribute('src', /.*set=set3/);
    await expect(page.getByTestId('navbar-avatar')).toHaveAttribute('src', /.*set=set3/);

    // 3. Cambiar a Set 4: Gatitos
    const set4Btn = page.getByTestId('avatar-set-set4');
    await set4Btn.click();
    await expect(set4Btn).toHaveClass(/active-set/);
    await expect(profileAvatar).toHaveAttribute('src', /.*set=set4/);
    await expect(page.getByTestId('navbar-avatar')).toHaveAttribute('src', /.*set=set4/);

    // 4. Regresar a Set 1: Robots
    const set1Btn = page.getByTestId('avatar-set-set1');
    await set1Btn.click();
    await expect(set1Btn).toHaveClass(/active-set/);
    await expect(profileAvatar).toHaveAttribute('src', /.*set=set1/);
    await expect(page.getByTestId('navbar-avatar')).toHaveAttribute('src', /.*set=set1/);
  });

  test('4. Debe probar la interacción con los modos de juego (Rosco y Trivia)', async () => {
    const playRoscoBtn = page.getByTestId('play-rosco-btn');
    await expect(playRoscoBtn).toBeEnabled();
    await playRoscoBtn.click();

    // Al navegar a la pantalla del Rosco, volver al lobby usando volver-lobby-btn
    const volverLobbyBtn = page.getByTestId('volver-lobby-btn');
    if (await volverLobbyBtn.isVisible()) {
      await volverLobbyBtn.click();
    }

    const playTriviaBtn = page.getByTestId('play-trivia-btn');
    await expect(playTriviaBtn).toBeEnabled();
    await playTriviaBtn.click();

    // Al navegar a la pantalla de Trivia, volver al lobby usando volver-lobby-btn
    if (await volverLobbyBtn.isVisible()) {
      await volverLobbyBtn.click();
      await page.waitForURL((url) => url.pathname === '/');
    }
  });

  test('5. Debe generar nuevos bancos y mostrar la fuente utilizada', async () => {
    await page.goto('/');
    await expect(page.getByTestId('bank-generation-card')).toBeVisible();
    await expect(page.getByTestId('bank-generation-card')).toContainText('Banco local');

    const generateButton = page.getByTestId('generate-banks-btn');
    await expect(generateButton).toBeEnabled();
    await generateButton.click();
    await expect(generateButton).toHaveText('GENERAR NUEVAS PARTIDAS');
    await expect(page.getByTestId('bank-generation-card')).toContainText('API externa');
  });

  test('6. Debe permitir previsualizar la partida de hoy', async () => {
    await page.goto('/');
    await expect(page.getByTestId('today-game-preview')).toBeVisible();
    await expect(page.getByTestId('today-game-preview-content')).not.toBeVisible();

    await page.getByTestId('today-game-preview-toggle').click();
    await expect(page.getByTestId('today-game-preview-content')).toBeVisible();
    await expect(page.getByTestId('today-game-preview-content')).toContainText('ROSCO');
    await expect(page.getByTestId('today-game-preview-content')).toContainText('TRIVIA');
  });

  test('7. Debe conservar los modos de juego durante la carga y ante errores de perfil', async () => {
    await page.goto('/');
    holdProfileResponse = true;
    await page.reload();

    await expect(page.getByTestId('profile-loading')).toBeVisible();
    await expect(page.getByTestId('play-rosco-btn')).toBeEnabled();
    await expect(page.getByTestId('play-trivia-btn')).toBeEnabled();
    await expect(page.getByTestId('stats-grid')).not.toBeVisible();

    await expect.poll(() => releaseProfileResponse !== undefined).toBe(true);
    holdProfileResponse = false;
    releaseProfileResponse?.();
    releaseProfileResponse = undefined;

    for (const status of [404, 500]) {
      profileStatus = status;
      await page.reload();

      const profileError = page.getByTestId('profile-error');
      await expect(profileError).toBeVisible();
      await expect(profileError).toHaveAttribute('role', 'alert');
      await expect(page.getByTestId('play-rosco-btn')).toBeEnabled();
      await expect(page.getByTestId('play-trivia-btn')).toBeEnabled();
      await expect(page.getByTestId('stats-grid')).not.toBeVisible();
      await expect(page.getByTestId('profile-avatar-img')).not.toBeVisible();
    }

    profileStatus = 200;
  });

  test('8. Debe realizar Logout seguro cerrando la sesión en Keycloak y retornando al modo Kiosk', async () => {
    const logoutBtn = page.getByTestId('logout-btn');
    await expect(logoutBtn).toBeVisible();
    await logoutBtn.click();

    // Confirmar retorno al estado Kiosk inicial
    await expect(page.getByTestId('kiosk-section')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('kiosk-login-btn')).toBeVisible();
    await expect(page.getByTestId('login-btn')).toBeVisible();
    await expect(page.getByTestId('user-session-bar')).not.toBeVisible();
  });
});
