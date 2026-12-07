# Frontend - DACS Pasapalabra & Trivia

Aplicación Angular standalone. Para preparar Docker, Keycloak, Nginx y todos los servicios desde un equipo nuevo, sigue la guía principal en [../README.md](../README.md).

## Requisitos

- Node.js compatible con Angular CLI 22: Node 22.22.3 o posterior dentro de 22.x, Node 24.15.0 o posterior dentro de 24.x, o Node 26 o posterior.
- pnpm 12.3.4, indicado en `package.json`.
- Para probar el flujo completo de autenticación local: Docker, el proxy HTTPS local y la entrada de `pasapalabra.bet` en el archivo `hosts`. Consulta [../README.md](../README.md).
- Para probar la generación real de bancos: PostgreSQL, Keycloak, Backend, BFF, Conector y las APIs externas disponibles.

## Preparar el frontend

Desde esta carpeta, instala las dependencias con el lockfile:

```powershell
pnpm install --frozen-lockfile
```

Repite este paso al clonar el repositorio en otro equipo o después de actualizar `pnpm-lock.yaml`.

Antes de compilar o iniciar Backend/BFF por primera vez, instala también los DTOs compartidos desde la raíz:

```powershell
cd ..
cd DtosCompartidos
mvn install -DskipTests
cd ..
cd frontend
```

## Ejecutar en desarrollo

### Integración con el proxy Nginx local

Nginx debe poder alcanzar el servidor de desarrollo desde Docker. En Windows, inicia todos los servicios locales desde la raíz con `.\start-local.ps1` siguiendo la guía principal.

Para iniciar solo Angular manualmente (desde esta carpeta, en cualquier sistema):

```powershell
pnpm exec ng serve --host 0.0.0.0 --port 4200
```

El servidor acepta el hostname `pasapalabra.bet`, que está permitido explícitamente en `angular.json`; no desactives la validación del host. Abre `https://pasapalabra.bet` para probar juntos Angular, el BFF y Keycloak.

### Ejecutar solo el servidor Angular

Para desarrollar la interfaz sin pasar por Nginx:

```powershell
pnpm start
```

Angular queda disponible en `http://localhost:4200/`. Este modo sirve para revisar la interfaz, pero no sustituye la configuración HTTPS para probar el flujo completo de autenticación/API: los entornos del frontend apuntan a `https://pasapalabra.bet`.

## Compilar y probar

Build de producción:

```powershell
pnpm run build
```

Pruebas unitarias con Vitest:

```powershell
pnpm test
```

Pruebas E2E con Playwright en el modo configurado por el proyecto:

**Advertencia:** la suite completa incluye registro, verificación de correo y recuperación de contraseña reales en Keycloak. Crea cuentas de prueba y mensajes en Mailpit y no elimina automáticamente esos datos; otras pruebas pueden generar partidas o resultados. Úsala solo en un entorno de prueba aislado y descartable, nunca contra una instalación con datos reales ni producción.

Para la suite completa prepara el entorno de la guía principal: PostgreSQL, Keycloak con el realm y tema del proyecto, Mailpit (`localhost:8025`), conector, Backend, BFF, proxy HTTPS, dominio local y Angular accesible desde el proxy. Las llamadas a APIs externas requieren conectividad. Inicia Angular manualmente con `--host 0.0.0.0` si el proxy está en Docker: el servidor automático de Playwright escucha solo en `127.0.0.1` y puede no ser accesible desde el contenedor. Playwright puede reutilizar un servidor existente en `4200`.

Define `PLAYWRIGHT_BASE_URL=https://pasapalabra.bet` y `PLAYWRIGHT_E2E_USERNAME`/`PLAYWRIGHT_E2E_PASSWORD` para una cuenta **de prueba** existente en ese entorno; algunos tests se omiten si faltan. No guardes credenciales en el repositorio ni uses una cuenta real. `PLAYWRIGHT_BASE_URL` configura la URL base, pero el flujo de autenticación todavía contiene URLs fijas de `https://pasapalabra.bet` y Mailpit en `localhost:8025`; cambiar solo esa variable no permite trasladar toda la suite a otro entorno. El servidor automático de Playwright no levanta los demás servicios. El navegador acepta certificados HTTPS autofirmados.

```powershell
pnpm run test:e2e
```

Modo headless:

```powershell
pnpm run test:e2e:headless
```

Si Playwright informa que falta el navegador, instala Chromium con:

```powershell
pnpm exec playwright install chromium
```

## Configuración y diagnóstico

Los endpoints de desarrollo y producción están definidos en `src/environments/` y usan:

- API: `https://pasapalabra.bet/api`
- Keycloak: `https://pasapalabra.bet/auth`, realm `pasapalabra`, cliente `pasapalabra-frontend`

Si `https://pasapalabra.bet/` muestra `502 Bad Gateway`, confirma que Angular esté iniciado en el puerto `4200` con `--host 0.0.0.0`, que Nginx esté activo y que el equipo tenga la entrada `127.0.0.1 pasapalabra.bet` en su archivo `hosts`.

Si el navegador muestra un error de certificado, sigue los pasos para crear y confiar el certificado local en [../README.md](../README.md). Cada integrante debe generar su propio certificado; no compartas la clave privada.
