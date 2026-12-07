# Contratos de Integración de API (Contract-First)

Este documento define los contratos formales simétricos entre el Frontend (Angular), el Backend For Frontend (BFF) y los Microservicios.

---

## 1. Módulo: Perfil de Jugador y Avatar (HU 1 / DG-16)

- **Tickets Asociados:**
  - Frontend: `DG-17` (Desarrollado en Angular)
  - BFF: `DG-18` (Spring Boot Java 21)
  - `DG-19` (Conector RoboHash) queda fuera del alcance: el avatar se genera en el navegador.
  - QA: `DG-20` (Validación funcional Gherkin)

### 1.1. Endpoint BFF: Obtener Perfil del Jugador Autenticado

- **Método HTTP:** `GET`
- **Ruta BFF:** `/bff/api/player/profile`
- **Ruta Gateway (Nginx):** `/api/player/profile`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>` (Keycloak) con rol `ROLE_USER` o `ROLE_ADMIN`.
- **Códigos de Respuesta:**
  - `200 OK`: Perfil y estadísticas obtenidos exitosamente.
  - `401 Unauthorized`: Petición anónima o token JWT expirado/inválido.
  - `403 Forbidden`: JWT válido sin `ROLE_USER` ni `ROLE_ADMIN`.
  - `502 Bad Gateway`: Error de conectividad o error 5xx del backend.

El BFF deriva `idUsuario` de `sub`, `username` de `preferred_username`, `email` de `email` y `roles` de las authorities JWT. No acepta una identidad del cliente. Reenvía el JWT entrante al backend, que valida el token y exige que el `sub` coincida con `{idUsuario}`. Una fila de perfil faltante se crea con acumulados cero; se suman los resultados nuevos persistidos sin duplicar los acumulados históricos. Las posiciones almacenadas antiguamente no se consideran actuales; consultar el endpoint de ranking para conocer la posición real.

#### DTO Simétrico (Spring Boot Java 21):

```java
package com.dacs.bff.dto;

import java.util.List;

public record UserStats(
    int partidasJugadas,
    int partidasGanadas,
    int puntajeAcumulado,
    Integer posicionRankingSemanal,
    Integer posicionRankingGlobal,
    boolean historicoEstimado
) {}

public record PlayerProfileResponse(
    String idUsuario,
    String username,
    String email, // opcional; se omite si no está presente en el JWT
    List<String> roles,
    UserStats stats,
    String avatarSet // nullable
) {}
```

#### Modelo Simétrico (TypeScript Angular):

```typescript
export type AvatarSet = 'set1' | 'set2' | 'set3' | 'set4';

export interface UserStats {
  partidasJugadas: number;
  partidasGanadas: number;
  puntajeAcumulado: number;
  posicionRankingSemanal?: number;
  posicionRankingGlobal?: number;
  historicoEstimado?: boolean;
}

export interface PlayerProfileResponse {
  idUsuario: string;
  username?: string | null;
  email?: string;
  roles: string[];
  stats: UserStats;
  avatarSet?: AvatarSet | null;
}

// Estado de presentación local; no es parte del transporte HTTP.
export interface UserProfile extends Omit<PlayerProfileResponse, 'avatarSet'> {
  username: string | null;
  avatarUrl: string;
  avatarSet: AvatarSet;
}
```

#### Ejemplo de Carga JSON (Payload 200 OK):

```json
{
  "idUsuario": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "username": "jugador1",
  "email": "jugador1@pasapalabra.bet",
  "roles": [
    "ROLE_USER"
  ],
  "stats": {
    "partidasJugadas": 12,
    "partidasGanadas": 8,
    "puntajeAcumulado": 1540,
    "historicoEstimado": false
  }
}
```

El frontend genera `avatarUrl` con `https://robohash.dark-gaming.com/{encodeURIComponent(username)}?set={set}`. `PUT /api/player/avatar` recibe `{"avatarSet":"set1"}` (también set2, set3 o set4); el BFF reenvía el JWT a `PUT /player-profiles/me/identity/avatar` y el backend deriva el propietario de `sub`. `GET /player-profiles/me/identity` actualiza el nombre desde el JWT verificado y persiste `set1` si aún no había selección; la consulta del ranking también sincroniza la identidad propia. El antiguo `POST /api/player/result` devuelve 410 y no acepta puntajes proporcionados por el cliente.

### 1.2. Sets de Avatar Soportados (RoboHash)

| Set | Nombre Visual | Descripción |
| :--- | :--- | :--- |
| `set1` | Robots | Autómatas retro clásicos |
| `set2` | Monstruos | Criaturas fantásticas pixel-friendly |
| `set3` | Disembodied Heads | Cabezas flotantes / Aliens |
| `set4` | Gatitos | Felinos espaciales |

---


## 2. Módulo: Modo Pasapalabra (Rosco Interactivo - HU 2 / DG-21 & HU 3 / DG-26)

- **Tickets Asociados:**
  - Frontend: `DG-22` (Visualización del Rosco, letras A-Z y visor de palabra) & `DG-27` (Acciones y estados)
  - BFF: `DG-28` (Endpoints `/api/game/rosco/start` y `/api/game/rosco/validate`)
  - Backend: `DG-24` (Entidad PartidaPP, ofuscación de respuestas)
  - Conector: `DG-23` (Random Words API / Diccionario y traducción)
  - QA: `DG-25` y `DG-29` (Pruebas funcionales Gherkin)

### 2.1. Endpoint BFF: Iniciar Nueva Partida de Rosco

- **Método HTTP:** `POST`
- **Ruta BFF:** `/bff/api/game/rosco/start`
- **Ruta Gateway (Nginx):** `/api/game/rosco/start`
- **Query param:** `modalidad=COMPLETO` (predeterminada) o `modalidad=REDUCIDO`.
- **Duración:** las partidas nuevas usan 120 segundos de juego efectivo en ambas modalidades, sin contar la pausa de revelación; las históricas pueden tener otra duración.
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>`
- **Códigos de Respuesta:**
  - `200 OK`: Partida creada con definiciones y longitudes, sin exponer respuestas; COMPLETO incluye el rosco entero y REDUCIDO un subconjunto.
  - `401 Unauthorized`: Token ausente o inválido.

#### DTO Simétrico (Spring Boot Java 21):

```java
package com.dacs.bff.dto.rosco;

import java.util.List;

public record LetraRoscoDto(
    String letra,
    String estado, // PENDIENTE, ACTUAL, ACERTADA, ERRADA, PASADA
    String definicion,
    int longitud,
    String prefijo, // EMPIEZA_CON, CONTIENE; default: EMPIEZA_CON
    List<String> letrasPista,
    Boolean pistaUsada,
    Integer puntosPotenciales
) {}

public record PartidaRoscoDto(
    String idPartida,
    int puntaje,
    int tiempoRestante, // segundos iniciales, ej. 120
    List<LetraRoscoDto> letras,
    int indiceActual,
    String estadoPartida // EN_PROGRESO, COMPLETADA, TIEMPO_AGOTADO, FINALIZADA
) {}
```

#### Modelo Simétrico (TypeScript Angular):

```typescript
export type EstadoLetra = 'PENDIENTE' | 'ACTUAL' | 'ACERTADA' | 'ERRADA' | 'PASADA';
export type PrefijoLetra = 'EMPIEZA_CON' | 'CONTIENE';
export type EstadoPartida = 'EN_PROGRESO' | 'COMPLETADA' | 'TIEMPO_AGOTADO' | 'FINALIZADA';

export interface LetraRosco {
  letra: string;
  estado: EstadoLetra;
  definicion: string;
  longitud: number;
  prefijo: PrefijoLetra;
  letrasPista?: (string | null)[];
  pistaUsada?: boolean;
  puntosPotenciales?: number;
}

export interface PartidaRosco {
  idPartida: string;
  puntaje: number;
  tiempoRestante: number;
  letras: LetraRosco[];
  indiceActual: number;
  estadoPartida: EstadoPartida;
}
```

El BFF normaliza `FINALIZADA` a `COMPLETADA` y usa `EMPIEZA_CON` cuando el Backend no envía prefijo.

#### Ejemplo de Carga JSON (Payload 200 OK):

```json
{
  "idPartida": "pp-session-789a",
  "puntaje": 0,
  "tiempoRestante": 120,
  "indiceActual": 0,
  "estadoPartida": "EN_PROGRESO",
  "letras": [
    {
      "letra": "A",
      "estado": "ACTUAL",
      "definicion": "Instrumento musical de cuerda formado por un marco triangular y cuerdas paralelas.",
      "longitud": 4,
      "prefijo": "EMPIEZA_CON"
    },
    {
      "letra": "B",
      "estado": "PENDIENTE",
      "definicion": "Embarcación con el fondo cóncavo y con cubierta, de mayor tamaño que una lancha.",
      "longitud": 5,
      "prefijo": "EMPIEZA_CON"
    }
  ]
}
```

---


### 2.2. Endpoint BFF: Validar Respuesta de Turno en Rosco

- **Método HTTP:** `POST`
- **Ruta BFF:** `/bff/api/game/rosco/validate`
- **Ruta Gateway (Nginx):** `/api/game/rosco/validate`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>`
- **Códigos de Respuesta:**
  - `200 OK`: Validación exitosa (correcta o incorrecta), puntaje calculado y siguiente estado.
  - `400 Bad Request`: Petición con datos inválidos o letra no correspondiente al turno actual.
  - `401 Unauthorized`: Token ausente o inválido.

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.rosco;

public record ValidarRespuestaDto(
    String idPartida,
    String letra,
    String respuesta,
    boolean conPista
) {}

public record ResultadoValidacionDto(
    boolean esCorrecta,
    String palabraSolucion,
    int puntosOtorgados,
    int nuevoPuntaje,
    String nuevoEstado, // ACERTADA, ERRADA
    boolean partidaFinalizada,
    int tiempoRestante
) {}
```

#### Modelos Simétricos (TypeScript Angular):

```typescript
export interface ValidarRespuestaRequest {
  idPartida: string;
  letra: string;
  respuesta: string;
  conPista: boolean;
}

export interface ResultadoValidacionResponse {
  esCorrecta: boolean;
  palabraSolucion: string | null;
  puntosOtorgados: number;
  nuevoPuntaje: number;
  nuevoEstado: 'ACERTADA' | 'ERRADA';
  partidaFinalizada: boolean;
  tiempoRestante: number;
}
```

### 2.3. Endpoint BFF: Solicitar Pista en Turno Actual

- **Método HTTP:** `POST`
- **Ruta BFF:** `/bff/api/game/rosco/hint`
- **Ruta Gateway (Nginx):** `/api/game/rosco/hint`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>`

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.rosco;

import java.util.List;

public record SolicitarPistaDto(
    String idPartida,
    String letra
) {}

public record PistaReveladaDto(
    String letraPista,
    int posicion,
    List<String> letrasReveladas, // Ej: ["A", null, "C", null]
    int puntajePotencial // Reducido al 50% (50 pts)
) {}
```

#### Modelos Simétricos (TypeScript Angular):

```typescript
export interface SolicitarPistaRequest {
  idPartida: string;
  letra: string;
}

export interface PistaReveladaResponse {
  letraPista: string;
  posicion: number;
  letrasReveladas: (string | null)[];
  puntajePotencial: number;
}
```

### 2.4. Consultar, pasar y finalizar una partida de Rosco

- `GET /api/game/rosco/{idPartida}` devuelve el DTO `PartidaRoscoDto` para sincronizar estado y puntaje.
- `POST /api/game/rosco/pass` recibe `{ "idPartida": string, "letra": string }` y devuelve el DTO actualizado de la partida.
- `POST /api/game/rosco/{idPartida}/finish` expresa abandono: si la partida sigue activa o solo tiene un timeout pendiente sin resultado persistido, deja el puntaje en cero y devuelve `FINALIZADA`, aunque el scheduler ya haya marcado `TIEMPO_AGOTADO`. Si el resultado ya se persistió, conserva el estado y puntaje originales. Los estados históricos `COMPLETADA` sin resultado se conservan, pero este endpoint no los registra. Nunca convierte por sí solo un timeout pendiente en resultado.
- `POST /api/game/rosco/{idPartida}/confirm` permanece disponible para compatibilidad idempotente; el cliente actual no necesita solicitarlo.
- `POST /api/game/rosco/{idPartida}/resume` procesa la revelación transcurridos 1,8 segundos y devuelve la partida actualizada; corresponde a `POST /partidas/rosco/{idPartida}/reanudar` en Backend.

El estado de partida no incluye soluciones. `respuesta` es una cadena obligatoria de hasta 255 unidades UTF-16 (como `String.length()` en Java): una cadena vacía o de solo espacios cuenta como respuesta incorrecta; `null`, su ausencia o más de 255 unidades se rechazan con 400. El Frontend valida la longitud antes de enviar en ambos modos, conserva el texto y muestra un error recuperable sin detener el reloj ni cambiar la letra. Otros errores del servidor siguen tratándose como errores de sincronización. `validate` devuelve `palabraSolucion` únicamente ante un fallo y congela el reloj del Backend durante 1,8 segundos; el Frontend muestra la solución durante ese tiempo, conservando el foco del campo en modo de solo lectura. Las acciones de juego se rechazan durante la pausa.
El Backend rechaza `resume` antes de 1,8 segundos y serializa las operaciones de cada partida mediante un bloqueo transaccional. Ante un fallo de comunicación en `resume`, el Frontend consulta el estado y solo continúa si confirma que la partida avanzó; no reenvía una operación de resultado incierto. El tiempo mostrado descuenta conservadoramente la duración de ida y vuelta de las respuestas de estado y se reconcilia con el Backend al agotarse.

La última respuesta registra el resultado en la misma transacción; la revelación
dura 1,8 segundos aunque ya se haya registrado. Mientras sigue activo, el cliente
consulta el estado al agotarse el reloj y esa consulta registra el timeout si venció.
El proceso periódico puede actualizar el estado sin cliente, pero nunca registra puntos
por sí solo. El cierre explícito y las consultas se serializan por partida: si el cierre
gana, la partida queda en cero aunque haya vencido; si una consulta activa ya registró
el resultado, el cierre lo conserva. Un cierre que no llega al servidor no permite inferir
la intención de abandonar.
El navegador intenta cerrar la partida en segundo plano y no espera confirmación ni
muestra avisos persistentes. Los cierres pendientes se conservan en `sessionStorage`,
asociados al `sub` autenticado cuando está disponible; solo se reenvían bajo esa identidad.
Si no se puede verificar el `sub` al iniciar una partida, el cierre no se envía ni se
encola y el error queda en consola. Las entradas heredadas sin `sub` se conservan, pero
se omiten en los reintentos para no atribuirlas a otra cuenta.
Se reintentan al iniciar la app, recuperar la conexión y, ante fallos, con un número limitado
de reintentos. Se retiran solo al recibir un estado terminal del servidor. El navegador puede
interrumpir una solicitud o perder el almacenamiento de sesión, así que el reintento no
garantiza entrega. Si el servidor nunca recibe la intención de abandono, no puede distinguirla
de una desconexión; una consulta independiente posterior al vencimiento se interpreta como
timeout activo y puede registrar el resultado. Cancelar HTTP en el navegador no revierte
operaciones ya recibidas, por lo que el intento de cierre tampoco deshace una respuesta
que el servidor haya aceptado antes.

La pausa, duración y confirmación se persisten en `partida_rosco.revelacion_iniciada_en`,
`duracion_segundos` y `resultado_pendiente` (nullable). El proyecto usa
`spring.jpa.hibernate.ddl-auto=update`; Hibernate necesita permisos para agregar
columnas en instalaciones existentes, o el esquema debe actualizarse previamente.
El valor histórico NULL no se interpreta como resultado pendiente y no se modifica
una partida histórica terminada. Las partidas nuevas guardan 120 segundos.

Cuando `duracion_segundos` es NULL, el Backend calcula seis segundos por cada letra realmente persistida (por ejemplo, 144 para 24 letras y 72 para 12), sin rellenar la columna. Una cantidad de letras vacía o que desborde el cálculo, y una duración persistida no positiva, producen errores explícitos.

Una versión intermedia usó 120 segundos sin guardar la duración. Sus registros son indistinguibles de los históricos y también se interpretan con seis segundos por letra; por lo tanto, no puede garantizarse su duración real. `iniciada_en` tampoco permite identificarlos con certeza porque se ajusta durante las pausas. Las partidas ya finalizadas o agotadas no se reabren.

### 2.5. Contrato interno Backend: Iniciar partida Rosco (DG-24)

Este endpoint es interno del microservicio Backend y no modifica el contrato público del BFF ni el modelo de Frontend.

- **Método HTTP:** `POST`
- **Ruta Backend:** `/backend/partidas/rosco` (puerto `9003`)
- **Body:** No requiere body.
- **Autenticación:** No requiere autenticación.
- **Respuesta `201 Created`:** El DTO `PartidaRosco` existente, con `Location` apuntando a la partida creada. Las palabras de respuesta no se exponen.
- **Fuente de palabras:** banco estático local del Backend, sin llamadas HTTP externas ni configuración de URL.
- **COMPLETO:** las 24 letras canónicas del rosco, en orden.
- **REDUCIDO:** selección aleatoria de 12 letras, conservando el orden canónico.
- El banco del Backend replica las letras, respuestas y definiciones de `BANCO_PALABRAS_ROSCO` en el Frontend. Las respuestas se conservan en persistencia y no se exponen en el DTO de partida.
- **Persistencia:** POST devuelve `201 Created` y persiste la partida y sus letras; no existe una dependencia del servicio mock para iniciar Backend en Docker.

Verificar la creación de una partida sin body:

```sh
curl.exe -i -X POST http://localhost:9003/backend/partidas/rosco
```

La respuesta debe ser `201 Created`; las palabras de respuesta no se exponen.


---

## 3. Módulo: Modo Trivia Clásica (OpenTDB - HU 4 / DG-30)

- **Tickets Asociados:**
  - Frontend: `DG-31` (Tablero de Trivia, temporizador 20s y opciones múltiples)
  - BFF: Endpoints `/api/game/trivia/start` y `/api/game/trivia/answer`
  - Conector: `DG-32` (Cliente HTTP a OpenTDB por categoría y dificultad)
  - Backend: `DG-33` (Persistencia de aciertos, tiempos de respuesta y multiplicadores)
  - QA: `DG-34` (Pruebas del modo trivia y opciones barajadas)

### 3.1. Endpoint BFF: Iniciar Partida de Trivia

- **Método HTTP:** `POST`
- **Ruta BFF:** `/bff/api/game/trivia/start`
- **Ruta Gateway (Nginx):** `/api/game/trivia/start`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>`
- **Códigos de Respuesta:**
  - `200 OK`: Partida de trivia creada con la primera pregunta y opciones barajadas.
  - `400 Bad Request`: Parámetros de categoría o dificultad inválidos.
  - `401 Unauthorized`: Token ausente o expirado.

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.trivia;

import java.util.List;

public record IniciarTriviaDto(
    String categoria, // CIENCIA, HISTORIA, ENTRETENIMIENTO, GEOGRAFIA, CULTURA_GENERAL
    String dificultad, // FACIL, MEDIA, DIFICIL
    int cantidadPreguntas // 5 o 10
) {}

public record PreguntaTriviaDto(
    String idPregunta,
    int numero,
    int totalPreguntas,
    String categoria,
    String dificultad,
    String enunciado,
    List<String> opciones, // 4 opciones barajadas sin exponer cuál es la correcta
    String opcionCorrecta, // null hasta recibir ResultadoTriviaDto
    int tiempoLimite // 20 segundos
) {}

public record PartidaTriviaDto(
    String idPartida,
    String categoria,
    String dificultad,
    int puntaje,
    PreguntaTriviaDto preguntaActual,
    String estadoPartida, // EN_PROGRESO, COMPLETADA, ABANDONADA
    int totalPreguntas,
    int preguntasAcertadas,
    int preguntasErradas,
    List<PreguntaTriviaDto> preguntas
) {}
```

#### Modelos Simétricos (TypeScript Angular):

```typescript
export type DificultadTrivia = 'FACIL' | 'MEDIA' | 'DIFICIL';
export type CategoriaTrivia = 'CIENCIA' | 'HISTORIA' | 'ENTRETENIMIENTO' | 'GEOGRAFIA' | 'CULTURA_GENERAL';
export type EstadoTrivia = 'EN_PROGRESO' | 'COMPLETADA' | 'TIEMPO_AGOTADO' | 'ABANDONADA';

export interface IniciarTriviaRequest {
  categoria: CategoriaTrivia;
  dificultad: DificultadTrivia;
  cantidadPreguntas: number;
}

export interface PreguntaTrivia {
  idPregunta: string;
  numero: number;
  totalPreguntas: number;
  categoria: string;
  dificultad: DificultadTrivia;
  enunciado: string;
  opciones: string[];
  opcionCorrecta?: string | null;
  tiempoLimite: number;
}

export interface PartidaTrivia {
  idPartida: string;
  categoria: CategoriaTrivia;
  dificultad: DificultadTrivia;
  puntaje: number;
  preguntaActual: PreguntaTrivia | null;
  estadoPartida: EstadoTrivia;
  totalPreguntas: number;
  preguntasAcertadas: number;
  preguntasErradas: number;
  preguntas?: PreguntaTrivia[];
}
```

### 3.2. Endpoint BFF: Responder Pregunta de Trivia

- **Método HTTP:** `POST`
- **Ruta BFF:** `/bff/api/game/trivia/responder`
- **Ruta Gateway (Nginx):** `/api/game/trivia/responder`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>`

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.trivia;

public record ResponderTriviaDto(
    String idPartida,
    String idPregunta,
    String opcionSeleccionada,
    int tiempoRestante // compatibilidad: el servidor calcula el tiempo de forma independiente
) {}

public record ResultadoTriviaDto(
    boolean esCorrecta,
    String opcionCorrecta,
    int puntosBase,
    int bonificacionTiempo,
    int puntosTotalesPregunta,
    int nuevoPuntajeAcumulado,
    PreguntaTriviaDto siguientePregunta, // null si fue la última pregunta
    boolean partidaFinalizada
) {}
```

#### Modelos Simétricos (TypeScript Angular):

```typescript
export interface ResponderTriviaRequest {
  idPartida: string;
  idPregunta: string;
  opcionSeleccionada: string;
  tiempoRestante: number;
}

export interface ResultadoTriviaResponse {
  esCorrecta: boolean;
  opcionCorrecta: string;
  puntosBase: number;
  bonificacionTiempo: number;
  puntosTotalesPregunta: number;
  nuevoPuntajeAcumulado: number;
  siguientePregunta: PreguntaTrivia | null;
  partidaFinalizada: boolean;
}
```

`responder` registra el resultado en la misma transacción al procesar la última
pregunta y devuelve `partidaFinalizada: true`. Una opción vacía comunica vencimiento
y se rechaza si el plazo real de 20 segundos aún no terminó. `POST
/api/game/trivia/{idPartida}/siguiente` avanza tras una respuesta no final; en
partidas ya completadas devuelve su estado sin registrar duplicados. `POST
/api/game/trivia/{idPartida}/finalizar` abandona si aún no terminó, pone el puntaje
en cero y no crea un resultado para el ranking; repetido sobre una partida completada
conserva el resultado. Sin respuesta del cliente el vencimiento no completa ni puntúa
la partida. El frontend conserva los cierres pendientes en `sessionStorage` y los reintenta
al iniciar la app o recuperar la conexión, con reintentos automáticos limitados ante fallos;
los elimina solo tras confirmar un estado terminal.
El navegador puede interrumpir el intento y la entrega no está garantizada si no hay conexión
o se pierde el almacenamiento de sesión.

---
## 4. Módulo: Cierre de Partida y Tabla de Posiciones (Leaderboard - HU 5 / DG-35)

- **Tickets Asociados:**
  - Frontend: `DG-36` (Pantalla de resumen de partida y componente visual de Leaderboard)
  - BFF: `DG-38` (Endpoint GET `/api/v1/ranking/top` o `/api/ranking/top` con datos consolidados)
  - Backend: `DG-37` (Resultados persistidos para ranking semanal y global)
  - QA: `DG-39` (Validación de actualización de ranking y cierre de partida)

### 4.1. Endpoint BFF: Consultar Tabla de Posiciones (Top Leaderboard)

- **Método HTTP:** `GET`
- **Ruta BFF:** `/bff/api/ranking/top`
- **Ruta Gateway (Nginx):** `/api/ranking/top`
- **Parámetros Query:**
  - `periodo`: `SEMANAL` o `GLOBAL` (por defecto)
  - `modo`: `TODOS` (por defecto), `ROSCO` o `TRIVIA`
  - `limit`: Entero entre 1 y 100 (por defecto 10)
- **Seguridad:** `Authorization: Bearer <JWT>` obligatorio.
- **Códigos de Respuesta:**
  - `200 OK`: Lista de líderes y posición del usuario solicitante.
  - `400 Bad Request`: Período, modo o límite inválido.

SEMANAL comprende los últimos siete días hasta el instante de consulta y no incluye
acumulados sin fecha. Los filtros por modo no incluyen acumulados sin modo.
Los empates se ordenan por `idUsuario` ascendente y reciben posiciones secuenciales.
En GLOBAL/TODOS y en las estadísticas del perfil se prioriza un acumulado histórico
no vacío sobre las filas antiguas sin ID del mismo jugador y se suman los resultados
identificados. Si no hay acumulado, se suman las filas antiguas. Al coexistir ambos,
`historicoEstimado` marca la entrada y la respuesta: el total exacto no es reconstruible
y la política puede subcontar partidas. En estadísticas también se marca estimado
si una fila antigua incluida no indica si fue ganada. Ningún jugador se excluye por
ambigüedad. `fechaRegistro` y aciertos reflejan las filas detalladas disponibles,
no los acumulados sin fecha ni detalle. La posición
del usuario se calcula sobre todos los resultados, aun si queda fuera del límite. El
nombre propio proviene del JWT actual; el de otros jugadores es el último
`preferred_username` verificado al iniciar partida, consultar ranking, cargar perfil
o guardar avatar, y puede estar
desactualizado hasta la próxima sincronización. No se usa el nombre histórico del
resultado. Nombre y avatar son null si no hay identidad verificada; el set inicial
persistido es `set1`.

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.ranking;

import java.time.Instant;
import java.util.List;

public record RankingEntry(
    int posicion,
    String idUsuario,
    String username,
    String avatarUrl,
    String avatarSet,
    String modoJuego, // TODOS, ROSCO, TRIVIA
    long puntaje,
    long aciertos,
    long totalPreguntas,
    Instant fechaRegistro,
    boolean historicoEstimado
) {}

public record RankingResponse(
    String periodo, // SEMANAL, GLOBAL
    String modoJuego, // TODOS, ROSCO, TRIVIA
    int totalJugadores,
    List<RankingEntry> topJugadores,
    RankingEntry posicionUsuarioActual,
    boolean historicoEstimado
) {}

public record ResumenPartidaDto(
    String idPartida,
    String modoJuego, // ROSCO, TRIVIA
    int puntajeFinal,
    int aciertos,
    int errores,
    int totalPreguntas,
    int tiempoSegundos,
    double precision,
    String rangoAlcanzado // NOVATO, VETERANO, MAESTRO, LEGENDARIO
) {}
```

#### Modelos Simétricos (TypeScript Angular):

```typescript
export type PeriodoRanking = 'SEMANAL' | 'GLOBAL';
export type ModoJuegoRanking = 'TODOS' | 'ROSCO' | 'TRIVIA';
export type RangoArcade = 'NOVATO' | 'VETERANO' | 'MAESTRO' | 'LEGENDARIO';

export interface RankingEntry {
  posicion: number;
  idUsuario: string;
  username: string | null;
  avatarUrl: string | null;
  avatarSet: string | null;
  modoJuego: ModoJuegoRanking;
  puntaje: number;
  aciertos: number;
  totalPreguntas: number;
  fechaRegistro: string | null;
  historicoEstimado?: boolean;
}

export interface RankingLeaderboard {
  periodo: PeriodoRanking;
  modoJuego: ModoJuegoRanking;
  totalJugadores: number;
  topJugadores: RankingEntry[];
  posicionUsuarioActual?: RankingEntry | null;
  historicoEstimado?: boolean;
}

export interface ResumenPartida {
  idPartida: string;
  modoJuego: 'ROSCO' | 'TRIVIA';
  puntajeFinal: number;
  aciertos: number;
  errores: number;
  totalPreguntas: number;
  tiempoSegundos: number;
  precision: number;
  rangoAlcanzado: RangoArcade;
}
```

#### Ejemplo de Payload JSON (200 OK):

```json
{
  "periodo": "SEMANAL",
  "modoJuego": "TODOS",
  "totalJugadores": 48,
  "historicoEstimado": false,
  "topJugadores": [
    {
      "posicion": 1,
      "idUsuario": "usr-alex-pixel",
      "username": "AlexPixel",
      "avatarUrl": "https://robohash.dark-gaming.com/AlexPixel?set=set1",
      "avatarSet": "set1",
      "modoJuego": "TODOS",
      "puntaje": 2400,
      "aciertos": 24,
      "totalPreguntas": 25,
      "fechaRegistro": "2026-11-01T18:30:00Z",
      "historicoEstimado": false
    },
    {
      "posicion": 2,
      "idUsuario": "usr-cyber-queen",
      "username": "CyberQueen",
      "avatarUrl": "https://robohash.dark-gaming.com/CyberQueen?set=set1",
      "avatarSet": "set1",
      "modoJuego": "TODOS",
      "puntaje": 2150,
      "aciertos": 10,
      "totalPreguntas": 10,
      "fechaRegistro": "2026-11-01T20:15:00Z",
      "historicoEstimado": false
    },
    {
      "posicion": 3,
      "idUsuario": "usr-franky-retro",
      "username": "FrankyRetro",
      "avatarUrl": "https://robohash.dark-gaming.com/FrankyRetro?set=set1",
      "avatarSet": "set1",
      "modoJuego": "TODOS",
      "puntaje": 1980,
      "aciertos": 19,
      "totalPreguntas": 25,
      "fechaRegistro": "2026-11-02T08:45:00Z",
      "historicoEstimado": false
    }
  ],
  "posicionUsuarioActual": {
    "posicion": 7,
    "idUsuario": "usr-jugador1",
    "username": "jugador1",
    "avatarUrl": "https://robohash.dark-gaming.com/jugador1?set=set1",
    "avatarSet": "set1",
    "modoJuego": "TODOS",
    "puntaje": 1540,
    "aciertos": 14,
    "totalPreguntas": 20,
    "fechaRegistro": "2026-11-02T09:10:00Z",
    "historicoEstimado": false
  }
}
```

---
