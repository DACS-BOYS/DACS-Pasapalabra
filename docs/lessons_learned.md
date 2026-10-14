# Bitácora Técnica y Lecciones Aprendidas (DACS - Pasapalabra & Trivia)

Este documento funciona como memoria técnica viva para registrar decisiones complejas, errores resueltos y configuraciones críticas que ahorren tiempo a todo el equipo (tanto a quienes usen IA como a quienes programen de forma manual).

---

## 1. Infraestructura y Red (Nginx, Docker & SSL)

- **Dominio y Entorno Real del Proyecto:**
  - El proyecto utiliza **`pasapalabra.bet`** como dominio local simulado con SSL, y **`pasapalabra.duckdns.org`** para el despliegue externo/producción (en lugar del `dacs2026.local` estándar de clase).
- **Ubicación Centralizada de Nginx (Prohibido Duplicar):**
  - Nginx, los certificados SSL y `default.conf` se administran exclusivamente desde `/home/maximo/Código/nginx-docker`. No se replica dentro de los repositorios de código para evitar desincronización de configuraciones o certificados.
- **Desarrollo híbrido con `host.docker.internal`:**
  - En el `docker-compose.yml` de Nginx (`/home/maximo/Código/nginx-docker`), se utiliza `extra_hosts: ["host.docker.internal:host-gateway"]`.
  - Esto permite que Nginx corra en Docker mientras el BFF (`:9001`) y el Backend (`:9003`) se ejecutan directamente en la máquina host durante el desarrollo (vía STS/IDE o consola), acelerando el ciclo de prueba sin necesidad de reempaquetar imágenes Docker en cada cambio.
- **Buffers de Nginx para Keycloak:**
  - En `default.conf` para `location /auth`, es indispensable configurar:
    ```nginx
    proxy_buffer_size 128k;
    proxy_buffers 4 256k;
    proxy_busy_buffers_size 256k;
    ```
    Esto previene errores `502 Bad Gateway` causados por headers de cookies y tokens JWT de gran tamaño que emite Keycloak.
- **Certificados SSL Autofirmados (OpenSSL + SAN):**
  - Para que navegadores basados en Chromium (Chrome, Brave, Edge) no bloqueen el dominio local `https://pasapalabra.bet`, el certificado debe generarse incluyendo extensiones SAN (*Subject Alternative Name*).
  - En Windows/Linux, es indispensable instalar el certificado en el almacén de entidades de raíz de confianza local.
- **Header crítico en Nginx para Keycloak:**
  - En el bloque `location /auth/` de Nginx, es obligatorio enviar `proxy_set_header X-Forwarded-Proto $scheme;` y `proxy_set_header X-Forwarded-Port $server_port;`. Sin esto, Keycloak asume que la petición es HTTP insegura y rechaza las redirecciones HTTPS.
- **Reescritura de rutas para el BFF:**
  - El Gateway recibe peticiones en `/api/(.*)` y las reescribe a `/bff/$1` hacia `http://host.docker.internal:9001` (o contenedor `ms-bff:9001` en compose integrado). En frontend Angular, el environment apunta a `/api`.

---

## 2. Java 21, Spring Boot & Maven

- **Importación de certificados en la JVM:**
  - Si un microservicio Spring Boot debe comunicarse por HTTPS localmente con otro servicio o con Keycloak, el certificado `server.crt` debe importarse en el almacén `cacerts` del JDK (`keytool -import -trustcacerts ...`).
- **Inyección de dependencias:**
  - Usar siempre inyección por **constructor** para componentes de Spring Boot en lugar de `@Autowired` suelto en atributos. Esto facilita las pruebas unitarias y garantiza la inmutabilidad de los servicios.
- **Manejo global de excepciones (`@ControllerAdvice`):**
  - Mapear explícitamente excepciones de dominio a códigos HTTP limpios (`400 Bad Request`, `404 Not Found`, `500 Internal Server Error`) con un DTO de error uniforme que el `errorInterceptor` de Angular pueda parsear sin romper la vista.

---

## 3. Frontend (Angular) & Gestor de Paquetes

- **Uso estricto de `pnpm` / `pnpx`:**
  - Todo el equipo y los asistentes de IA deben usar `pnpm` para evitar inconsistencias en el árbol de dependencias y no mezclar `package-lock.json` con `pnpm-lock.yaml`.
- **Regla de dependencia:**
  - Las pantallas de Angular pueden importar `core/`, pero `core/` **nunca** debe importar pantallas ni componentes de presentación.
- **Environments por compilación:**
  - Nunca importar `environment.development.ts` a mano en el código. Siempre importar `src/environments/environment.ts`, y dejar que Angular CLI haga el `fileReplacements` según el comando (`ng serve` vs `ng build --configuration=production`).

---

## 4. APIs Externas y Lógica de Juego

- **Traducción de Random Words API:**
  - La API de palabras aleatorias devuelve definiciones en inglés. La traducción al español se centraliza en el `ms-conector` antes de alimentar el Rosco, manteniendo al BFF y al Frontend limpios de esa lógica externa.
- **Avatares automáticos (RoboHash):**
  - Se generan de manera puramente determinista vía URL: `https://robohash.org/{username}`. No requieren almacenar archivos binarios pesados en la base de datos, solo persistir el username y construir la URL o cachearla.

---

## 5. Metodología de Equipo y Flujo con Asistentes IA

- **Especificar en Jira antes de Programar (Spec-First):**
  - En equipos mixtos (donde algunos integrantes usan IA y otros no), la IA **no debe codificar a ciegas**. Primero debe redactar la especificación técnica en Jira (Gherkin, DTOs simétricos y endpoints) y esperar la validación de un humano. Esto evita sobreescrituras, discrepancias de contratos y asegura trazabilidad académica limpia.
- **División de Roles en Subagentes (Orquestador -> Developer -> Tester):**
  - El Orquestador especifica en Jira y gestiona la puerta de aprobación humana.
  - El Developer implementa el código y pruebas unitarias.
  - El Tester ejecuta las validaciones en una sesión aislada, eliminando sesgos de confirmación antes de autorizar la entrega del commit al desarrollador.
