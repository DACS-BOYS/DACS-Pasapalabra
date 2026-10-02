# Bitácora Técnica y Lecciones Aprendidas (DACS - Pasapalabra & Trivia)

Este documento funciona como memoria técnica viva para registrar decisiones complejas, errores resueltos y configuraciones críticas que ahorren tiempo a todo el equipo (tanto a quienes usen IA como a quienes programen de forma manual).

---

## 1. Infraestructura y Red (Nginx, Docker & SSL)

- **Certificados SSL Autofirmados (OpenSSL + SAN):**
  - Para que navegadores basados en Chromium (Chrome, Brave, Edge) no bloqueen el dominio local `https://dacs2026.local`, el certificado debe generarse incluyendo extensiones SAN (*Subject Alternative Name*).
  - En Windows/Linux, es indispensable instalar el certificado en el almacén de entidades de raíz de confianza local.
- **Header crítico en Nginx para Keycloak:**
  - En el bloque `location /auth/` de Nginx, es obligatorio enviar `proxy_set_header X-Forwarded-Proto $scheme;`. Sin esto, Keycloak asume que la petición es HTTP insegura y rechaza las redirecciones HTTPS.
- **Reescritura de rutas para el BFF:**
  - El Gateway recibe peticiones en `/api/(.*)` y las reescribe a `/bff/$1` hacia el contenedor `ms-bff:9001`. En frontend Angular, el environment de producción debe apuntar simplemente a `/api` (mismo origen, sin URLs hardcodeadas con puertos).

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
