# AGENTS.md — Contexto y Guía del Proyecto DACS (Pasapalabra & Trivia)

Este documento centraliza todas las directivas técnicas, metodológicas, arquitectónicas y de equipo para el desarrollo del proyecto integrador de la materia **Desarrollo de Aplicaciones Cliente Servidor (DACS) - 5.º Año**.

---

## 0. Restricciones Críticas del Entorno para IAs

1. **PROHIBICIÓN ABSOLUTA DE COMANDOS GIT:**
   - **NUNCA ejecutar comandos de Git** en la terminal (`git commit`, `git push`, `git add`, `git checkout`, `git merge`, `git branch`, `git reset`, etc.).
   - La gestión de ramas, commits, resolución de conflictos y sincronización con el repositorio remoto es responsabilidad **exclusiva de los desarrolladores humanos** (Máximo y los integrantes del equipo).
2. **USO OBLIGATORIO DE PNPM / PNPX:**
   - **SIEMPRE utilizar `pnpm` o `pnpx`** para la instalación de dependencias, ejecución de scripts y comandos de Angular CLI (`pnpm install`, `pnpm run build`, `pnpm test`, `pnpx ng ...`).
   - Se prohíbe el uso de `npm`, `yarn` o Plug'n'Play (`pnp`) en cualquier parte del proyecto.
3. **DISEÑO CONTRACT-FIRST (Simetría Front-Back):**
   - Antes de implementar cualquier lógica, los DTOs de Spring Boot y las interfaces/modelos de TypeScript en Angular deben definirse con los mismos nombres y tipos de atributos para evitar desincronizaciones entre integrantes.
4. **JIRA COMO ÚNICA FUENTE DE LA VERDAD Y TRANSICIONES OBLIGATORIAS:**
   - Dado que el equipo está compuesto por 6 personas y varios no utilizan IA, el estado de las tareas, asignaciones y avance vive **exclusivamente en Jira**. No crear archivos Markdown de seguimiento de tareas que queden desactualizados respecto al tablero.
   - **Transición y Cierre Obligatorio:** Toda tarea iniciada por la IA debe moverse a `En curso` (`21`), y al superar la auditoría del Tester, el Orquestador **DEBE transicionar obligatoriamente el ticket a `Listo` (Done - id `41`)** en Jira mediante la herramienta MCP y dejar un comentario con el resumen de la solución y las pruebas superadas.
5. **SUGERENCIA PROACTIVA DE CONVENTIONAL COMMITS:**
   - Como la IA tiene prohibido ejecutar Git, al finalizar satisfactoriamente cualquier cambio o implementación de código, la IA **DEBE proveer obligatoriamente al final de su respuesta el comando Git listo para copiar y pegar**, utilizando la especificación de **Conventional Commits** e incluyendo la clave del ticket de Jira (`feat(DG-xx): ...`, `fix(DG-xx): ...`, `test(DG-xx): ...`, `refactor(DG-xx): ...`).
   - Esto garantiza la trazabilidad exigida por la cátedra sin que el desarrollador deba redactar manualmente el mensaje de commit.
6. **ARQUITECTURA DE SUBAGENTES Y FLUJO SPEC-FIRST (Orchestrator -> Developer -> Tester):**
   - **Exclusividad de Roles y Sesiones Aisladas:**
     - El **Orquestador (Arquitecto)** es el agente principal: analiza, diseña DTOs simétricos, redacta la especificación en Jira (`DG-xx`) y coordina las fases. **Tiene prohibido escribir código funcional en las aplicaciones o validar sus propios cambios.**
     - El **Developer (Subagente)** es invocado mediante `invoke_subagent` únicamente tras la aprobación humana: escribe el código de la solución y sus pruebas unitarias. **Tiene prohibido actuar como tester independiente.**
     - El **Tester (Subagente Independiente)** es invocado en una **sesión limpia y aislada** (sin compartir el contexto o scratchpad del Developer): ejecuta las suites (`mvn clean test`, `pnpm test`), audita contra los criterios Gherkin de Jira y emite un veredicto formal (`APROBADO` o `RECHAZADO`).
   - **PUNTO DE CONTROL HUMANO OBLIGATORIO (Human Approval Gate):**
     - El Orquestador tiene **estrictamente prohibido invocar al Developer sin la aprobación explícita previa** del desarrollador humano (Máximo o PO).
     - El Orquestador debe presentar la especificación técnica con su clave de Jira y detenerse a esperar el visto bueno.
7. **GESTIÓN EXTERNA DE NGINX Y PORTABILIDAD DEL REPOSITORIO (CERO RUTAS ABSOLUTAS):**
   - El proxy inverso Nginx y los certificados SSL se gestionan de forma **externa e independiente al repositorio de la aplicación** (por ejemplo, en la máquina de Máximo se ubica en un contenedor externo `nginx-docker`, pero otros integrantes pueden tener su propia configuración).
   - **PROHIBIDO TERMINANTEMENTE hardcodear rutas absolutas locales** (ej. `/home/maximo/...`) en archivos del repositorio, scripts compartidos o archivos `docker-compose.yml`. Todo debe ser 100% relativo y portable para los 6 integrantes del equipo.
   - **PROHIBIDO duplicar una carpeta `nginx` dentro de `dacs-pasapalabra`**. Si el agente requiere reiniciar o verificar Nginx, **debe preguntar al desarrollador humano la ubicación de su Nginx** en lugar de asumir rutas fijas.
   - El `docker-compose.yml` de `dacs-pasapalabra` se enfoca de forma portable en los servicios del proyecto (PostgreSQL, pgAdmin, Keycloak, BFF y Backend) utilizando exclusivamente rutas relativas (`./bff`, `./backend`).
8. **MEMORIA LOCAL DEL DESARROLLADOR (`DEVELOPER_LOCAL.md` - IGNORADA EN GIT):**
   - Para registrar rutas absolutas o particularidades de la máquina del desarrollador (ej. ubicación de su Nginx externo, comandos o alias locales), se utiliza **`DEVELOPER_LOCAL.md`** en la raíz (ignorado en `.gitignore`).
   - El agente debe consultar `DEVELOPER_LOCAL.md` si existe antes de consultar al usuario. Si un dato es específico de la máquina de un programador, debe persistirse allí y **NUNCA en archivos versionados del repositorio**.
   - Se provee una plantilla de referencia versionada: [`DEVELOPER_LOCAL.example.md`](file:///home/maximo/Código/dacs-pasapalabra/DEVELOPER_LOCAL.example.md).
9. **TESTING E2E OBLIGATORIO CON PLAYWRIGHT EN CADA ITERACIÓN FRONTEND (Modo Headed / Visual):**
   - Cada incremento, componente o pantalla desarrollado en el Frontend debe contar **obligatoriamente con una suite completa de pruebas End-to-End con Playwright** (`frontend/e2e/*.spec.ts`).
   - Las pruebas no deben limitarse al "camino feliz": deben auditar exhaustivamente cada botón, conmutador de estado, tarjeta interactiva, formulario, flujo real de autenticación/login contra Keycloak y logout seguro.
   - Por directiva de supervisión humana, la configuración de Playwright debe ejecutarse por defecto en **modo visible (Headed con `headless: false` y `slowMo`)** para que el desarrollador humano pueda presenciar las interacciones y validaciones en su pantalla.
   - Scripts requeridos en `frontend/package.json`: `pnpm run test:e2e` (headed por defecto) y `pnpm run test:e2e:headless`.

---

## 1. Información General y Objetivos

- **Proyecto:** Plataforma de juego interactiva web con dos modalidades: **Modo Pasapalabra (Rosco)** y **Modo Trivia (Conocimiento general)**.
- **Fecha Límite para MVP:** **30 de noviembre**.
- **Repositorio:** [dacs-pasapalabra](file:///home/maximo/Código/dacs-pasapalabra)
- **Instancia Jira:** `https://tanigadea.atlassian.net` (Proyecto: `DACS2026 - GX`, Clave: `DG`, Tablero: `34`).
- **Naturaleza del Proyecto:** Sistema distribuido multicapa empresarial con separación estricta de responsabilidades, contenerización completa (Docker), proxy inverso / API Gateway (Nginx con HTTPS local), orquestación BFF, microservicios desacoplados y gestión de identidad con Keycloak.

---

## 2. Metodología de Trabajo y Normas de Jira

1. **Tablero Kanban:** Se utiliza flujo continuo Kanban en Jira (sin sprints rígidos de Scrum), priorizando el backlog y realizando revisiones periódicas.
2. **Regla de Oro:** **"Documentar antes de programar"**. Toda funcionalidad debe estar definida, cargada en Jira y estimada en subtareas antes de escribir código.
3. **Estructura Troncal de 2 Épicas (Exigencia de Cátedra):**
   - **`DG-2: Definición del Proyecto`**: Requisitos funcionales y no funcionales, investigación de APIs, diagramas de clases, mockups de pantallas y definición de arquitectura.
   - **`DG-3: Desarrollo del MVP`**: Configuración de infraestructura (Docker/Nginx), desarrollo del BFF, microservicios, frontend Angular, base de datos y seguridad.
4. **Historias de Usuario y Formato Gherkin:**
   - Redacción estándar: `Como [rol], necesito [funcionalidad] para [objetivo]`.
   - Criterios de Aceptación obligatorios en formato **Gherkin**:
     ```gherkin
     Dado que [condición previa / contexto]
     Cuando [acción del usuario o evento del sistema]
     Entonces [resultado esperado observable]
     Y [efecto secundario o persistencia]
     ```
5. **Trazabilidad Git - Jira:**
   - Cada rama de desarrollo debe incluir el código del ticket: `feature/DG-xx-descripcion` o `fix/DG-xx-descripcion`.
   - Los commits y Pull Requests deben referenciar el ID del ticket para mantener trazabilidad de punta a punta.
   - **Formato en Jira:** Escribir siempre en texto plano legible sin caracteres markdown agresivos (evitar `*palabra*`, `h2.`, `{code}`) para evitar que se renderice como texto crudo en la interfaz de Jira.
6. **Protocolo para Agentes de IA (Ciclo Orchestrator -> Developer -> Tester):**
   - **Paso 1 (Especificación Técnica en Jira - Orquestador):**
     - El agente principal actúa bajo la skill `.agents/skills/orchestrator/SKILL.md`.
     - Analiza el alcance técnico y redacta o complementa la historia/subtarea en Jira (`DG-xx`) con:
       - Criterios de Aceptación en formato **Gherkin**.
       - Contrato técnico explícito: endpoints HTTP, métodos y DTOs simétricos (Java y TypeScript).
       - Archivos afectados y dependencias entre servicios.
       - Estrategia de pruebas unitarias (`MockMvc` en backend, Jasmine/Vitest en frontend).
   - **Paso 2 (Punto de Control y Aprobación Humana - Human Gate):**
     - El Orquestador expone al desarrollador humano el resumen de la propuesta y la clave del ticket en Jira (`DG-xx`).
     - **El Orquestador tiene prohibido invocar al Developer o escribir código hasta que el desarrollador responda con su visto bueno ("Aprobado", "Adelante", etc.).**
   - **Paso 3 (Implementación - Subagente Developer):**
     - Aprobada la tarea, el Orquestador invoca al subagente `developer` (`.agents/skills/developer/SKILL.md`) vía `invoke_subagent`.
     - El Developer implementa el código respetando el contrato definido y escribe los tests unitarios correspondientes.
     - Ejecuta las pruebas locales (`mvn clean test` / `pnpm test`) asegurando compilación limpia.
   - **Paso 4 (Auditoría Adversarial - Subagente Tester):**
     - El Orquestador invoca al subagente `tester` (`.agents/skills/tester/SKILL.md`) en una **sesión limpia e independiente**.
     - El Tester ejecuta las suites de pruebas, valida los escenarios Gherkin de Jira y emite su veredicto formal (`APROBADO` o `RECHAZADO con observaciones`).
   - **Paso 5 (Cierre en Jira y Sugerencia de Commit - Orquestador):**
     - Con el veredicto favorable del Tester, el Orquestador **transiciona obligatoriamente el ticket en Jira a `Listo` (`41`)**, agrega un comentario de cierre detallando los archivos afectados y las pruebas superadas, y suministra el comando de commit en formato **Conventional Commits** (`feat(DG-xx): ...`, etc.) para que el desarrollador lo copie y ejecute en su terminal.

---

## 3. Equipo y Distribución de Roles (6 Integrantes)

Para garantizar un reparto equitativo de subtareas y visibilidad individual en Jira:

| Integrante | Rol | Responsabilidades Principales | Foco en Jira |
| :--- | :--- | :--- | :--- |
| **Integrante 1** | **Product Owner & QA / Test Lead** | Gestión del Backlog en Jira, redacción de HUs, definición de criterios Gherkin, diseño de casos de prueba y testing E2E. | HUs, DoD, validación de criterios, pruebas funcionales. |
| **Integrante 2** | **Frontend UI/UX Developer** | Implementación visual y componentes interactivos en Angular (Rosco animado, Tablero Trivia, Lobby, Leaderboard, CSS responsive). | Componentes visuales, animaciones, UX/UI, maquetado. |
| **Integrante 3** | **Frontend Architecture & Core** | Capa `core/` de Angular: `ApiService`, `BaseApiService`, Interceptors HTTP, Guards de 3 capas, `keycloak-angular` y environments. | Servicios HTTP, guards, interceptors, autenticación en front. |
| **Integrante 4** | **Backend BFF Developer** | Desarrollo del orquestador `ms-bff` (Spring Boot Java 21): controladores delgados, DTOs, validaciones `@Valid`, `@ControllerAdvice` global y tests con `MockMvc`. | Endpoints BFF, manejo global de errores, orquestación, tests unitarios. |
| **Integrante 5** | **Microservicios & APIs Lead** | Desarrollo del `ms-conector` en Spring Boot: integración con RoboHash, Random Words API, OpenTDB, lógica de traducción y clientes OpenFeign. | Conectores HTTP externos, DTOs de APIs, traducción de palabras. |
| **Integrante 6** | **DevOps, Data & Infra Lead** | Infraestructura con Docker Compose, Gateway Nginx con SSL (`dacs2026.local`), PostgreSQL 16 (`ms-backend` con JPA) y Keycloak. | Dockerfiles, compose, Nginx default.conf, DDL Postgres, Keycloak realm/roles. |

---

## 4. Arquitectura y Pautas Técnicas Obligatorias

### 4.1. Diagrama de Flujo del Sistema

```mermaid
flowchart TD
    Client["Cliente Browser (Angular SPA)"]
    Gateway["Proxy Inverso & Gateway (NGINX en Docker)<br/>dacs2026.local (HTTPS :443)"]
    Keycloak["IAM Keycloak (Docker :8080)<br/>/auth/"]
    BFF["MS BFF (Spring Boot Java 21 :9001)<br/>/api -> /bff"]
    Conector["MS Conector (Spring Boot)<br/>OpenFeign"]
    Backend["MS Backend (Spring Boot)<br/>OpenFeign"]
    Postgres[("PostgreSQL 16 (dacs_db :5432)<br/>pgAdmin :5050")]
    APIs["APIs Externas<br/>(RoboHash, RandomWords, OpenTDB)"]

    Client -->|HTTPS :443| Gateway
    Gateway -->|/auth/| Keycloak
    Gateway -->|/api/*| BFF
    Gateway -->|/* (Archivos estáticos)| Client

    BFF -->|OpenFeign| Conector
    BFF -->|OpenFeign| Backend
    Conector -->|HTTP Client| APIs
    Backend -->|Spring Data JPA| Postgres
```

### 4.2. Frontend (Angular)
- **Versión y Tipología:** Angular (Componentes Standalone, CSS clásico, **sin SSR**, **sin zonaless**).
- **Regla de Dependencia:** Las vistas usan `core/`. `core/` **nunca** importa componentes de pantallas.
- **Patrones de Diseño Exigidos:**
  - *Inyección de Dependencias:* Uso de `inject()` o constructores con `providedIn: 'root'`.
  - *Fachada:* `AuthService` para abstraer la sesión y roles de la UI.
  - *Template Method:* `BaseApiService` que encapsula llamadas HTTP reutilizables.
  - *Interceptors:* `authInterceptor` y `errorInterceptor` registrados con `provideHttpClient(withInterceptors([...]))`.
  - *Guards:* Autorización en 3 capas (UI ocultando botones, Router con `requireRole()`, y validación en Servidor).
- **Ambientes (Environments):**
  - Manejo por `fileReplacements` en `angular.json`.
  - `src/environments/environment.development.ts`: Local (`http://localhost:8080/api` o `http://localhost:9001/bff`).
  - `src/environments/environment.ts`: Producción (`https://dacs2026.local/api`).
  - Compilación productiva servida por Nginx con base-href: `ng build --configuration=production --base-href=/.../`.
- **Estrategia de Pruebas de Frontend:**
  - *Pruebas Unitarias:* Vitest con `pnpm test` (cobertura en models, services, guards, interceptors y componentes).
  - *Pruebas E2E Exhaustivas con Playwright:* `frontend/e2e/*.spec.ts` ejecutadas con `pnpm run test:e2e` en modo visible (**Headed** con `slowMo`). Valida caminos felices y adversos, cada botón e interacción de UI, y flujo completo de login/logout con Keycloak.

### 4.3. Infraestructura y Red (Docker & Nginx)
- **Dominio Local Seguro:** `pasapalabra.bet` (local con certificados SSL autofirmados y extensiones SAN) y `pasapalabra.duckdns.org` (producción).
- **Proxy Inverso (Nginx en `/home/maximo/Código/nginx-docker`):**
  - Puerto 80 redirige con `301` a puerto 443 (HTTPS forzado).
  - Bloque `/auth` redirige a Keycloak (`:8080`) con headers `X-Forwarded-Proto $scheme`, `X-Forwarded-Port $server_port` y buffers ampliados (`128k`/`256k`).
  - Bloque `/api/(.*)` reescribe a `/bff/$1` redirigiendo a `http://host.docker.internal:9001` (o `ms-bff:9001` en Docker).
  - Bloque `/` sirve los archivos estáticos de Angular (`try_files $uri $uri/ /index.html`).
- **Base de Datos:** PostgreSQL 16 (`dacs-db`, puerto 5432, base `dacs_db`, usuario `dacsuser`, pass `dacs2026`) + `pgadmin4` en puerto 5050.

### 4.4. Backend For Frontend (BFF)
- **Stack:** Java 21, Spring Boot (empaquetado como ejecutable `.jar`, sin Tomcat externo), Maven (`pom.xml`), configuración en `application.yml` (puerto `9001`, context-path `/bff`).
- **Estructura en Capas:**
  - `Controllers`: Delgados, sólo atienden HTTP y validan (`@Valid`).
  - `Services`: Lógica de negocio (interfaz `Service` + implementación `ServiceImpl`). Inyección por constructor (no `@Autowired` suelto en campos).
  - `DTOs`: Objetos simétricos a los modelos e interfaces de Angular.
- **Manejo Centralizado de Excepciones:** `@ControllerAdvice` global mapeando:
  - `400 Bad Request` (`InvalidDataException`).
  - `404 Not Found` (`ResourceNotFoundException`).
  - `500 Internal Server Error` (errores no controlados).
- **Calidad y Monitoreo:**
  - `spring-boot-starter-actuator` para `/health`, `/metrics`, `/info`.
  - Tests unitarios obligatorios en controladores con `MockMvc` / `Mockito`. Prohibido saltar tests en la compilación Maven.

### 4.5. Microservicio Conector y Microservicio Backend
- **`ms-conector`:** Encargado exclusivo de consumir APIs externas, mapear DTOs foráneos y resolver la traducción/adaptación de palabras y preguntas.
- **`ms-backend`:** Encargado exclusivo del dominio de negocio y la persistencia de usuarios, partidas y ranking en PostgreSQL.
- **Comunicación entre microservicios:** A través de clientes declarativos con **OpenFeign**.

### 4.6. Seguridad (Keycloak)
- Servidor IAM Keycloak desplegado en contenedor.
- Realm y clientes configurados para Frontend y Microservicios.
- Integración en frontend con `keycloak-angular` y `keycloak-js`.
- Verificación de tokens JWT y roles en el BFF.

---

## 5. Dinámica del Juego y APIs Externas

1. **Modo Pasapalabra (Rosco Interactivo):**
   - Rondas de letras (A-Z o subconjunto configurable de 10 a 15 letras).
   - Acciones: Responder palabra, Pasapalabra (pasa a segunda vuelta) o Pedir Pista (revela letra aleatoria penalizando el 50% del valor).
   - Fin de partida: Completar todas las letras o fin del temporizador global (ej. 120s).
   - Motor: **Random Words API** (entrega palabra y definición; requiere capa de traducción a español en el `ms-conector`).
2. **Modo Trivia Clásica:**
   - Rondas rápidas (5 o 10 preguntas) divididas por categoría y dificultad (Fácil, Media, Difícil).
   - Preguntas de 4 opciones o V/F contrarreloj (20s por pregunta).
   - Motor: **Open Trivia Database (OpenTDB)** (provee preguntas, respuestas correctas e incorrectas).
3. **Identidad de Jugador y Leaderboard:**
   - **RoboHash:** Generación procedural automática de avatares según el alias o username.
   - Puntuación: Registro de aciertos, penalizaciones y bonificaciones por velocidad.
   - Leaderboard persistido en PostgreSQL con ranking global y semanal.
