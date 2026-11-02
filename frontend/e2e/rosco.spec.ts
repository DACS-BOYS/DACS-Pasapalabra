import { test, expect, Page } from '@playwright/test';
import { LETRAS_ROSCO } from '../src/app/core/models/rosco.model';

test.describe.serial('Pantalla de Rosco - Suite E2E Completa Franky Dark Arcade (DG-22 & DG-27)', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. Debe navegar desde el Lobby hasta la pantalla del Rosco (/rosco) tras autenticación', async () => {
    // 1. Acceder a la raíz del juego
    await page.goto('/');

    // 2. Si está en modo Kiosk, autenticarse con Keycloak SSO
    const kioskLoginBtn = page.getByTestId('kiosk-login-btn');
    if (await kioskLoginBtn.isVisible()) {
      await kioskLoginBtn.click();
      await page.waitForURL(/.*\/auth\/realms\/pasapalabra\/protocol\/openid-connect\/auth.*/);
      await page.fill('#username', 'jugador1');
      await page.fill('#password', 'jugador1');
      await page.click('#kc-login');
      await page.waitForURL('https://pasapalabra.bet/');
    }

    // 3. Confirmar que estamos en el dashboard con la tarjeta del Rosco visible
    const playRoscoBtn = page.getByTestId('play-rosco-btn');
    await expect(playRoscoBtn).toBeVisible();

    // 4. Hacer clic en "JUGAR ROSCO" y verificar transición a /rosco
    await playRoscoBtn.click();
    await page.waitForURL('**/rosco');
    expect(page.url()).toContain('/rosco');
  });

  test('2. Debe renderizar correctamente las 25 fichas circulares de letras (.letra-nodo)', async () => {
    // Verificar que existen exactamente las 25 letras estándar de Pasapalabra
    const nodos = page.locator('.letra-nodo');
    await expect(nodos).toHaveCount(25);

    // Verificar presencia de nodos de la A a la Z (excluyendo K y W)
    for (const letra of LETRAS_ROSCO) {
      const nodo = page.getByTestId(`letra-nodo-${letra}`);
      await expect(nodo).toBeVisible();
      await expect(nodo).toContainText(letra);
    }
  });

  test('3. Debe verificar que la letra A esté activa con su estilo diferencial (data-testid="letra-activa")', async () => {
    // 1. Comprobar el nodo activo
    const letraActiva = page.getByTestId('letra-activa');
    await expect(letraActiva).toBeVisible();
    await expect(letraActiva).toHaveText('A');

    // 2. Comprobar que el nodo A tiene la clase de estado letra-actual
    const nodoA = page.getByTestId('letra-nodo-A');
    await expect(nodoA).toHaveClass(/letra-actual/);
  });

  test('4. Debe verificar el temporizador digital corriendo (data-testid="rosco-timer")', async () => {
    const timerEl = page.getByTestId('rosco-timer');
    await expect(timerEl).toBeVisible();

    const t1Text = await timerEl.innerText();
    const t1 = parseInt(t1Text.trim(), 10);
    expect(t1).toBeGreaterThan(0);

    // Esperar al menos 1.5 segundos para comprobar decremento en vivo
    await page.waitForTimeout(1600);

    const t2Text = await timerEl.innerText();
    const t2 = parseInt(t2Text.trim(), 10);
    expect(t2).toBeLessThan(t1);
  });

  test('5. Debe verificar la definición textual y las casillas de longitud de palabra oculta', async () => {
    // 1. Indicador central de letra y prefijo
    const indicador = page.getByTestId('letra-indicador');
    await expect(indicador).toBeVisible();
    await expect(indicador).toContainText('A');
    await expect(indicador).toContainText('EMPIEZA CON');

    // 2. Definición textual de la letra A
    const definicion = page.getByTestId('definicion-texto');
    await expect(definicion).toBeVisible();
    await expect(definicion).toContainText('Máquina recreativa');

    // 3. Casillas de la palabra oculta (ARCADE = 6 letras)
    const casillasContainer = page.getByTestId('palabra-casillas');
    await expect(casillasContainer).toBeVisible();
    await expect(casillasContainer).toContainText('6 LETRAS');

    const slots = page.locator('.pixel-slot');
    await expect(slots).toHaveCount(6);
  });

  test('6. Debe auditar Turno 1 (Acierto Letra A), Turno 2 (Pista y Error Letra B) y Turno 3 (Pasapalabra Letra C) - DG-27', async () => {
    const respuestaInput = page.getByTestId('respuesta-input');
    const enviarBtn = page.getByTestId('enviar-btn');
    const pistaBtn = page.getByTestId('pista-btn');
    const pasapalabraBtn = page.getByTestId('pasapalabra-btn');
    const valorRonda = page.getByTestId('valor-ronda');
    const letraActiva = page.getByTestId('letra-activa');

    // --- TURNO 1: LETRA A ---
    // Verificar estado inicial en letra A
    await expect(letraActiva).toHaveText('A');
    await expect(valorRonda).toContainText('100 PTS');
    await expect(respuestaInput).toBeVisible();
    await expect(enviarBtn).toBeVisible();

    // Escribir "arcade" en el input y enviar
    await respuestaInput.fill('arcade');
    await enviarBtn.click();

    // Letra A se marca en verde (.letra-acertada)
    const nodoA = page.getByTestId('letra-nodo-A');
    await expect(nodoA).toHaveClass(/letra-acertada/);

    // Puntaje pasa a 100 PTS en la barra superior
    const scoreBadge = page.locator('.stat-number');
    await expect(scoreBadge).toHaveText('100');

    // El turno avanza a la letra B
    await expect(letraActiva).toHaveText('B');
    const nodoB = page.getByTestId('letra-nodo-B');
    await expect(nodoB).toHaveClass(/letra-actual/);

    // Verificar que el input de respuesta se haya limpiado
    await expect(respuestaInput).toHaveValue('');

    // --- TURNO 2: LETRA B ---
    // Presionar "PEDIR PISTA"
    await expect(pistaBtn).toBeEnabled();
    await pistaBtn.click();

    // Una casilla muestra una letra revelada y el valor baja a 50 PTS
    const slotRevelado = page.locator('.pixel-slot.pixel-revelado');
    await expect(slotRevelado).toHaveCount(1);
    await expect(valorRonda).toContainText('50 PTS');
    await expect(valorRonda).toContainText('(CON PISTA)');

    // El botón de pista queda deshabilitado
    await expect(pistaBtn).toBeDisabled();

    // Escribir respuesta errónea "ZZZ" y enviar
    await respuestaInput.fill('ZZZ');
    await enviarBtn.click();

    // Letra B se marca en rojo (.letra-errada)
    await expect(nodoB).toHaveClass(/letra-errada/);

    // El puntaje se mantiene en 100 PTS
    await expect(scoreBadge).toHaveText('100');

    // El turno avanza a la letra C
    await expect(letraActiva).toHaveText('C');
    const nodoC = page.getByTestId('letra-nodo-C');
    await expect(nodoC).toHaveClass(/letra-actual/);

    // Verificar que el input de respuesta se haya limpiado
    await expect(respuestaInput).toHaveValue('');

    // --- TURNO 3: LETRA C ---
    // Presionar "PASAPALABRA"
    await expect(pasapalabraBtn).toBeEnabled();
    await pasapalabraBtn.click();

    // Letra C se marca en amarillo (.letra-pasada)
    await expect(nodoC).toHaveClass(/letra-pasada/);

    // El puntaje se mantiene en 100 PTS
    await expect(scoreBadge).toHaveText('100');

    // El turno avanza a la letra D
    await expect(letraActiva).toHaveText('D');
    const nodoD = page.getByTestId('letra-nodo-D');
    await expect(nodoD).toHaveClass(/letra-actual/);

    // Verificar que el input de respuesta se mantenga limpio
    await expect(respuestaInput).toHaveValue('');
  });

  test('7. Debe verificar el botón de retorno al Lobby y retornar exitosamente', async () => {
    const volverBtn = page.getByTestId('volver-lobby-btn');
    await expect(volverBtn).toBeVisible();
    await volverBtn.click();

    // Confirmar que regresamos al Lobby
    await page.waitForURL('https://pasapalabra.bet/');
    await expect(page.getByTestId('dashboard-section')).toBeVisible();
  });
});
