import { defineConfig, devices } from '@playwright/test';

/**
 * Configuración de Playwright para DACS Pasapalabra & Trivia
 * Por defecto corre en modo HEADED (visible en pantalla para el desarrollador)
 * y con ignoreHTTPSErrors: true para certificados SSL locales autofirmados.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  expect: {
    timeout: 5000,
  },
  fullyParallel: false, // Secuencial para flujos de login/logout limpios
  forbidOnly: !!process.env['CI'],
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env['PLAYWRIGHT_BASE_URL'] || 'https://pasapalabra.bet',
    locale: 'es-AR',
    ignoreHTTPSErrors: true, // Acepta certificados SSL locales (pasapalabra.bet)
    headless: process.env['HEADLESS'] === 'true', // Por defecto FALSE (headed para ver el navegador)
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          slowMo: 400, // Retraso sutil de 400ms entre acciones para que sea cómodo de observar visualmente
        },
      },
    },
  ],
  webServer: {
    command: 'pnpm run start --host 127.0.0.1 --port 4200',
    url: 'http://127.0.0.1:4200',
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
