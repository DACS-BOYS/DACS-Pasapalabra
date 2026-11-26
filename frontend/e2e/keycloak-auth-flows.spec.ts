import { test, expect, Page, APIRequestContext } from '@playwright/test';

const MAILPIT_API_BASE = 'http://localhost:8025/api/v1';

interface MailpitMessageSummary {
  ID: string;
  Subject: string;
  To: Array<{ Address: string; Name: string }>;
}

interface MailpitMessageDetail {
  ID: string;
  Subject: string;
  HTML: string;
  Text: string;
}

async function waitForMailpitMessage(
  request: APIRequestContext,
  recipientEmail: string,
  subjectPart: string,
  timeoutMs: number = 15000
): Promise<MailpitMessageDetail> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const listResp = await request.get(`${MAILPIT_API_BASE}/messages`);
    if (listResp.ok()) {
      const data = (await listResp.json()) as { messages?: MailpitMessageSummary[] };
      const match = (data.messages ?? []).find(
        (m) =>
          m.To?.some((t) => t.Address.toLowerCase() === recipientEmail.toLowerCase()) &&
          m.Subject.toLowerCase().includes(subjectPart.toLowerCase())
      );

      if (match) {
        const detailResp = await request.get(`${MAILPIT_API_BASE}/message/${match.ID}`);
        if (detailResp.ok()) {
          return (await detailResp.json()) as MailpitMessageDetail;
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  throw new Error(
    `No se recibió correo en Mailpit para ${recipientEmail} con asunto "${subjectPart}" dentro de ${timeoutMs}ms`
  );
}

function extractFirstKeycloakActionLink(htmlOrText: string): string {
  const hrefMatch = htmlOrText.match(/href="(https?:\/\/[^"]+action-token[^"]+)"/i);
  if (hrefMatch && hrefMatch[1]) {
    return hrefMatch[1].replace(/&amp;/g, '&');
  }
  const plainMatch = htmlOrText.match(/(https?:\/\/[^\s"<]+action-token[^\s"<]+)/i);
  if (plainMatch && plainMatch[1]) {
    return plainMatch[1].replace(/&amp;/g, '&');
  }
  throw new Error('No se encontró enlace de acción de Keycloak en el cuerpo del correo.');
}

test.describe.serial('Keycloak Auth Flows (Tema Dark Arcade, Registro + Mailpit, Logout y Reset Password)', () => {
  let page: Page;
  const uniqueEmail = `e2e.${Date.now()}@pasapalabra.bet`;
  const testPassword = 'ArcadeUser2026!';

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      locale: 'es-AR',
      ignoreHTTPSErrors: true,
      viewport: { width: 1280, height: 720 },
    });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('1. Debe cargar el tema Dark Arcade en Keycloak con controles de Login, Recordarme, Olvidé mi contraseña y Registro', async () => {
    await page.goto('/');

    const loginBtn = page.getByTestId('login-btn');
    await expect(loginBtn).toBeVisible();
    await loginBtn.click();

    await page.waitForURL(/.*\/auth\/realms\/pasapalabra\/protocol\/openid-connect\/auth.*/);

    // Verificar hoja de estilo del tema custom pasapalabra-arcade
    const arcadeCssLink = page.locator('link[href*="pasapalabra-arcade/css/arcade-theme.css"]');
    await expect(arcadeCssLink).toHaveCount(1);

    // Verificar estilos Dark Arcade aplicados en la tarjeta principal
    const cardBg = await page.locator('.pf-v5-c-login__main').evaluate((el) => {
      return window.getComputedStyle(el).backgroundColor;
    });
    expect(cardBg).toBe('rgb(26, 26, 34)'); // #1a1a22

    // Verificar controles estándar de Keycloak
    await expect(page.locator('#username')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.locator('#kc-login')).toBeVisible();
    await expect(page.locator('#rememberMe')).toBeVisible();
    await expect(page.locator('label[for="rememberMe"]')).toContainText('Recordarme');

    const forgotLink = page.locator('a[href*="reset-credentials"]');
    await expect(forgotLink).toBeVisible();
    await expect(forgotLink).toContainText('Olvidé mi contraseña');

    const registerLink = page.locator('#kc-registration a');
    await expect(registerLink).toBeVisible();
  });

  test('2. Debe completar auto-registro, verificar correo en Mailpit con template arcade y autenticar como JUGADOR (ROLE_USER)', async ({
    request,
  }) => {
    const registerLink = page.locator('#kc-registration a');
    await registerLink.click();

    await expect(page.locator('#kc-register-form')).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#firstName')).toBeVisible();
    await expect(page.locator('#lastName')).toBeVisible();

    await page.fill('#email', uniqueEmail);
    if (await page.locator('#password').isVisible().catch(() => false)) {
      await page.fill('#password', testPassword);
      await page.fill('#password-confirm', testPassword);
    }
    await page.fill('#firstName', 'Jugador');
    await page.fill('#lastName', 'ArcadeE2E');

    await page.click('#kc-register-form [type="submit"]');

    // Verificar correo de verificación en Mailpit
    const emailMsg = await waitForMailpitMessage(request, uniqueEmail, 'Verific');
    expect(emailMsg.HTML).toContain('PASAPALABRA');
    expect(emailMsg.HTML).toContain('VERIFICAR');

    const verificationUrl = extractFirstKeycloakActionLink(emailMsg.HTML || emailMsg.Text);
    await page.goto(verificationUrl);

    // Si Keycloak solicita confirmar el enlace ("Haz click aquí para proceder")
    const confirmLink = page.locator('#kc-info-message a').first();
    if (await confirmLink.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmLink.click();
    }

    // En Keycloak 26 con verifyEmail=true, tras verificar el email puede pedir definir contraseña (UPDATE_PASSWORD)
    if (await page.locator('#kc-passwd-update-form').isVisible({ timeout: 3000 }).catch(() => false)) {
      await page.fill('#password-new', testPassword);
      await page.fill('#password-confirm', testPassword);
      await page.click('#kc-passwd-update-form [type="submit"]');
    }

    // Si Keycloak muestra página intermedia de confirmación/continuar, hacer clic
    const proceedLink = page.locator('#kc-info-wrapper a, .pf-v5-c-button.pf-m-primary, a:has-text("Continuar")').first();
    if (!page.url().startsWith('https://pasapalabra.bet/') && (await proceedLink.isVisible({ timeout: 2000 }).catch(() => false))) {
      await proceedLink.click();
    }

    await page.waitForURL('https://pasapalabra.bet/', { timeout: 15000 });

    // Confirmar autenticación en Lobby con ROLE_USER -> etiqueta JUGADOR
    await expect(page.getByTestId('user-session-bar')).toBeVisible();
    await expect(page.getByTestId('navbar-username')).toContainText(uniqueEmail);
    await expect(page.getByTestId('navbar-role')).toContainText('JUGADOR');
    await expect(page.getByTestId('dashboard-section')).toBeVisible();
    await expect(page.getByTestId('kiosk-section')).not.toBeVisible();
  });

  test('3. Debe realizar Logout seguro con redirección explícita al Lobby en estado Kiosk', async () => {
    const logoutBtn = page.getByTestId('logout-btn');
    await expect(logoutBtn).toBeVisible();
    await logoutBtn.click();

    await page.waitForURL('https://pasapalabra.bet/', { timeout: 15000 });
    await expect(page.getByTestId('kiosk-section')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('login-btn')).toBeVisible();
    await expect(page.getByTestId('user-session-bar')).not.toBeVisible();
  });

  test('4. Debe iniciar flujo "Olvidé mi contraseña" y recibir el correo de reseteo en Mailpit', async ({
    request,
  }) => {
    await page.getByTestId('login-btn').click();
    await page.waitForURL(/.*\/auth\/realms\/pasapalabra\/protocol\/openid-connect\/auth.*/);

    const forgotLink = page.locator('a[href*="reset-credentials"]');
    await expect(forgotLink).toBeVisible();
    await forgotLink.click();

    await expect(page.locator('#kc-reset-password-form')).toBeVisible();
    await page.fill('#username', uniqueEmail);
    await page.click('#kc-reset-password-form [type="submit"]');

    const resetMsg = await waitForMailpitMessage(request, uniqueEmail, 'contraseña');
    expect(resetMsg.HTML).toContain('PASAPALABRA');
    expect(resetMsg.HTML).toContain('RESTABLECER');
    const resetUrl = extractFirstKeycloakActionLink(resetMsg.HTML || resetMsg.Text);
    expect(resetUrl).toContain('action-token');
  });
});
