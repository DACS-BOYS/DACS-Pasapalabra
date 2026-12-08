import { test, expect, Page } from '@playwright/test';

const e2eUsername = process.env['PLAYWRIGHT_E2E_USERNAME'];
const e2ePassword = process.env['PLAYWRIGHT_E2E_PASSWORD'];
const e2eAdminUsername = process.env['PLAYWRIGHT_E2E_ADMIN_USERNAME'];
const e2eAdminPassword = process.env['PLAYWRIGHT_E2E_ADMIN_PASSWORD'];

async function loginThroughKeycloak(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/');
  await page.getByTestId('kiosk-login-btn').click();
  await page.waitForURL(/.*\/auth\/realms\/pasapalabra\/protocol\/openid-connect\/auth.*/);
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('#kc-login');
  await page.waitForURL((url) => url.pathname === '/');
}

async function setupCommonRoutes(
  page: Page,
  username: string,
  roles: Array<'ROLE_USER' | 'ROLE_ADMIN'>,
): Promise<void> {
  await page.route('**/api/ranking/top**', async (route) => {
    await route.fulfill({
      json: {
        periodo: 'SEMANAL',
        modoJuego: 'TODOS',
        totalJugadores: 0,
        topJugadores: [],
        posicionUsuarioActual: null,
      },
    });
  });

  await page.route('**/api/player/profile', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        idUsuario: `e2e-${username}`,
        username,
        avatarSet: 'set1',
        email: `${username}@example.test`,
        roles,
        stats: {
          partidasJugadas: 4,
          partidasGanadas: 2,
          puntajeAcumulado: 350,
          posicionRankingSemanal: 1,
          posicionRankingGlobal: 1,
        },
      }),
    });
  });

  await page.route('**/api/game/banks', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        roscoSource: 'LOCAL',
        triviaSource: 'LOCAL',
        rosco: [],
        trivia: [],
        roscoChanged: 0,
        triviaChanged: 0,
        warning: null,
      }),
    });
  });
}

test.describe('Panel de Administración y Protección de Rutas', () => {
  test.skip(
    !process.env['PLAYWRIGHT_BASE_URL'] || !e2eUsername || !e2ePassword,
    'La suite integrada requiere URL y credenciales de Keycloak provistas por entorno.',
  );

  test('1. Usuario con ROLE_USER en / no ve admin-link y al navegar a /admin es redirigido a /unauthorized', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      locale: 'es-AR',
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();

    try {
      await setupCommonRoutes(page, e2eUsername!, ['ROLE_USER']);
      await loginThroughKeycloak(page, e2eUsername!, e2ePassword!);

      await expect(page.getByTestId('user-session-bar')).toBeVisible();
      await expect(page.getByTestId('admin-link')).not.toBeVisible();

      await page.goto('/admin');
      await page.waitForURL((url) => url.pathname === '/unauthorized');
      await expect(page.getByRole('heading', { name: /403/ })).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('2. Usuario con ROLE_ADMIN ve PANEL ADMIN, accede a /admin, consulta /api/admin/status y regenera bancos', async ({
    browser,
  }) => {
    test.skip(
      !e2eAdminUsername || !e2eAdminPassword,
      'La prueba de administrador requiere credenciales ADMIN de Keycloak (PLAYWRIGHT_E2E_ADMIN_USERNAME / PLAYWRIGHT_E2E_ADMIN_PASSWORD).',
    );

    const context = await browser.newContext({
      locale: 'es-AR',
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();

    try {
      await setupCommonRoutes(page, e2eAdminUsername!, ['ROLE_ADMIN']);

      await page.route('**/api/admin/status', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            status: 'ACTIVE',
            message: 'Acceso de administrador concedido',
            timestamp: '2026-12-08T12:00:00',
          }),
        });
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
              {
                idPregunta: 'API-2',
                categoria: 'CIENCIA',
                dificultad: 'FACIL',
                enunciado: '¿Cuál es el símbolo químico del agua?',
                opcionCorrecta: 'H2O',
                distractores: ['CO2', 'O2', 'NaCl'],
              },
              {
                idPregunta: 'API-3',
                categoria: 'GEOGRAFIA',
                dificultad: 'FACIL',
                enunciado: '¿Cuál es la capital de Francia?',
                opcionCorrecta: 'París',
                distractores: ['Madrid', 'Roma', 'Berlín'],
              },
              {
                idPregunta: 'API-4',
                categoria: 'HISTORIA',
                dificultad: 'MEDIA',
                enunciado: '¿En qué año llegó el ser humano a la Luna?',
                opcionCorrecta: '1969',
                distractores: ['1959', '1972', '1965'],
              },
              {
                idPregunta: 'API-5',
                categoria: 'ARTE',
                dificultad: 'MEDIA',
                enunciado: '¿Quién pintó La noche estrellada?',
                opcionCorrecta: 'Vincent van Gogh',
                distractores: ['Pablo Picasso', 'Claude Monet', 'Salvador Dalí'],
              },
            ],
            roscoChanged: 1,
            triviaChanged: 5,
            warning: null,
          }),
        });
      });

      await loginThroughKeycloak(page, e2eAdminUsername!, e2eAdminPassword!);

      const adminLink = page.getByTestId('admin-link');
      await expect(adminLink).toBeVisible();
      await expect(adminLink).toContainText('PANEL ADMIN');
      await adminLink.click();

      await page.waitForURL((url) => url.pathname === '/admin');

      await expect(page.getByTestId('admin-status-badge')).toHaveText('ACTIVE');
      await expect(page.getByTestId('admin-status-message')).toContainText(
        'Acceso de administrador concedido',
      );

      const bankCard = page.getByTestId('bank-generation-card');
      await expect(bankCard).toBeVisible();
      await expect(bankCard).toContainText('Banco local');

      const todayPreview = page.getByTestId('today-game-preview');
      const todayPreviewContent = page.getByTestId('today-game-preview-content');
      await expect(todayPreview).toBeVisible();
      await expect(todayPreviewContent).toBeVisible();
      await expect(page.getByTestId('today-game-preview-toggle')).toHaveCount(0);
      await expect(todayPreviewContent).toContainText('ROSCO');
      await expect(todayPreviewContent).toContainText('TRIVIA');

      const generateBtn = page.getByTestId('generate-banks-btn');
      await expect(generateBtn).toBeEnabled();
      await generateBtn.click();

      await expect(generateBtn).toHaveText('GENERAR NUEVAS PARTIDAS');
      await expect(bankCard).toContainText('API externa');
      await expect(page.getByTestId('bank-generation-success')).toContainText(
        'Bancos actualizados: 1 palabras de Rosco y 5 preguntas de Trivia.',
      );
    } finally {
      await context.close();
    }
  });
});
