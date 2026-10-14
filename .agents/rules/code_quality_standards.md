# Estándares de Calidad y Arquitectura de Código (DACS)

Este documento define las reglas de codificación obligatorias que deben respetar tanto los desarrolladores humanos como los agentes de IA (`developer`, `tester`, `orchestrator`).

---

## 1. Backend (Spring Boot Java 21)

1. **Inyección de Dependencias por Constructor:**
   - Prohibido `@Autowired` en campos privados.
   - Usar `@RequiredArgsConstructor` de Lombok o constructores explícitos.
2. **Arquitectura en Capas Limpias:**
   - Controladores: Únicamente atienden HTTP, extraen parámetros, delegan al Service y retornan `ResponseEntity`.
   - Servicios: Interfaz (`GameService`) + Implementación (`GameServiceImpl`).
   - DTOs: Contratos simétricos con Angular. Validaciones con Bean Validation (`@Valid`, `@NotBlank`, `@Min`, `@Max`, `@NotNull`).
3. **Manejo Centralizado de Errores:**
   - No usar bloques `try/catch` vacíos o sueltos en controladores.
   - Lanzar excepciones de dominio (`ResourceNotFoundException`, `InvalidDataException`) y dejar que `@RestControllerAdvice` las mapee a respuestas HTTP uniformes (`ApiErrorResponse`).
4. **Testing Hermético:**
   - Tests en controladores con `MockMvc`.
   - Prohibido saltar tests en la compilación Maven (`-DskipTests` prohibido en CI/CD y evaluaciones).
   - En `backend/`, los tests de base de datos usan H2 en memoria (`src/test/resources/application.yml`) para no depender de que Postgres esté levantado durante la compilación.

---

## 2. Frontend (Angular 20+)

1. **Componentes Standalone:**
   - Sin módulos `NgModule` obsoletos.
   - Componentes con `standalone: true`, CSS clásico y arquitectura reactiva.
2. **Regla de Dependencias:**
   - Las vistas consumen `core/`.
   - `core/` **NUNCA** importa componentes de pantallas ni vistas.
3. **Gestión de Paquetes con PNPM:**
   - Exclusivamente `pnpm` o `pnpx`. Prohibido `npm`, `yarn` o `pnp`.
4. **Environments por Compilación:**
   - Siempre importar `src/environments/environment.ts`. Angular CLI sustituye el archivo según la configuración (`production` vs `development`).

---

## 3. Infraestructura y Red (Nginx & Docker)

1. **Dominio Local Seguro:**
   - Dominio: `https://pasapalabra.bet`.
   - Nginx rutea:
     - `/auth` -> Keycloak (`:8080`)
     - `/api/*` -> BFF (`:9001`) con rewrite a `/bff/*`
     - `/` -> Archivos estáticos de Angular (`/usr/share/nginx/html`)
2. **Hosts de Desarrollo:**
   - Uso de `host.docker.internal:host-gateway` para permitir que Nginx en Docker acceda a los microservicios Java corriendo en el host.
3. **Gestión Externa de Nginx y Cero Rutas Absolutas:**
   - Nginx se gestiona de forma externa e independiente al repositorio. Si el agente necesita intervenir en Nginx, debe consultar al usuario por su ubicación en lugar de asumir rutas fijas.
   - PROHIBIDO crear o copiar archivos o carpetas `nginx/` dentro de `dacs-pasapalabra`.
   - PROHIBIDO hardcodear rutas absolutas de usuario en archivos de configuración compartidos. El `docker-compose.yml` en la raíz de `dacs-pasapalabra` se encarga de PostgreSQL, pgAdmin, Keycloak, BFF y Backend usando rutas relativas.
