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
  - `404 Not Found`: No existe una fila de estadísticas para el `sub` del JWT.
  - `502 Bad Gateway`: Error de conectividad o error 5xx del backend.

El BFF deriva `idUsuario` de `sub`, `username` de `preferred_username`, `email` de `email` y `roles` de las authorities JWT. No acepta una identidad del cliente. Reenvía el JWT entrante como `Authorization: Bearer ...` a `GET /backend/player-profiles/{idUsuario}/stats`. El endpoint del backend valida el JWT incluso cuando se accede directamente al puerto 9003 y sólo permite que el claim `sub` coincida exactamente con `{idUsuario}`: token ausente o inválido devuelve 401 y un `sub` distinto devuelve 403. El backend obtiene estadísticas únicamente de una fila preexistente y devuelve 404 si no existe. Las rutas Rosco conservan su política de acceso existente.

#### DTO Simétrico (Spring Boot Java 21):

```java
package com.dacs.bff.dto;

import java.util.List;

public record UserStats(
    int partidasJugadas,
    int partidasGanadas,
    int puntajeAcumulado,
    Integer posicionRankingSemanal,
    Integer posicionRankingGlobal
) {}

public record PlayerProfileResponse(
    String idUsuario,
    String username,
    String email, // opcional; se omite si no está presente en el JWT
    List<String> roles,
    UserStatsDto stats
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
}

export interface PlayerProfileResponse {
  idUsuario: string;
  username: string;
  email?: string;
  roles: string[];
  stats: UserStats;
}

// Estado de presentación local; no es parte del transporte HTTP.
export interface UserProfile extends PlayerProfileResponse {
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
    "posicionRankingSemanal": 3,
    "posicionRankingGlobal": 15
  }
}
```

Las filas de estadísticas se provisionan fuera de este endpoint. No se crean perfiles ni estadísticas mock automáticamente. Las partidas Rosco existentes no están asociadas a usuarios, por lo que las estadísticas no se actualizan automáticamente y su integración queda fuera de esta HU. El frontend genera `avatarUrl` con `https://robohash.dark-gaming.com/{encodeURIComponent(username)}?set={set}`; tanto `avatarUrl` como `avatarSet` son estado de presentación local y nunca se envían al BFF.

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
    String estadoPartida // EN_PROGRESO, COMPLETADA, TIEMPO_AGOTADO
) {}
```

#### Modelo Simétrico (TypeScript Angular):

```typescript
export type EstadoLetra = 'PENDIENTE' | 'ACTUAL' | 'ACERTADA' | 'ERRADA' | 'PASADA';
export type PrefijoLetra = 'EMPIEZA_CON' | 'CONTIENE';
export type EstadoPartida = 'EN_PROGRESO' | 'COMPLETADA' | 'TIEMPO_AGOTADO';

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
    int puntosOtorgados,
    int nuevoPuntaje,
    String nuevoEstado, // ACERTADA, ERRADA
    boolean partidaFinalizada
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
  puntosOtorgados: number;
  nuevoPuntaje: number;
  nuevoEstado: 'ACERTADA' | 'ERRADA';
  partidaFinalizada: boolean;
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
- `POST /api/game/rosco/{idPartida}/finish` finaliza una partida y devuelve el DTO actualizado. Si el Backend devuelve estado `FINALIZADA`, el BFF lo presenta como `COMPLETADA`.

El resultado de `POST /api/game/rosco/validate` no expone `palabraSolucion`; la solución nunca forma parte del estado público del Frontend.

### 2.5. Contrato interno Backend: Iniciar partida Rosco (DG-24)

Este endpoint es interno del microservicio Backend y no modifica el contrato público del BFF ni el modelo de Frontend.

- **Método HTTP:** `POST`
- **Ruta Backend:** `/backend/partidas/rosco` (puerto `9003`)
- **Body:** No requiere body.
- **Autenticación:** No requiere autenticación.
- **Respuesta `201 Created`:** El DTO `PartidaRosco` existente, con `Location` apuntando a la partida creada. Las palabras de respuesta no se exponen.
- **Error `502 Bad Gateway`:** URL upstream ausente, falla HTTP/de red, lista vacía o datos upstream inválidos. En estos casos no se persiste una partida.

El Backend consulta mediante HTTP GET la URL completa configurada con `ROSCO_WORDS_API_URL`. En Compose, el hostname del mock es `rosco-words-mock` y su endpoint es `/api/palabra/lista` en el puerto `9002`. La respuesta es un array JSON directo, sin autenticación:

```json
[
  { "word": "árbol", "definition": "A perennial woody plant" },
  { "word": "Ñandú", "definition": "A large flightless bird" }
]
```

Cada elemento crea un turno en el mismo orden de la respuesta, sin exigir 25 elementos, cobertura del alfabeto ni iniciales únicas. `word` y `definition` se conservan; las definiciones pueden estar en inglés. La letra se deriva de la inicial de `word`, normalizada a mayúscula y sin diacríticos, excepto que `Ñ` se mantiene distinta de `N`.

#### Mock local para desarrollo

Compose incluye `rosco-words-mock`, un servidor Python sin dependencias externas que sirve una lista de palabras de ejemplo en `http://rosco-words-mock:9002/api/palabra/lista` dentro de la red de Docker. El Backend usa esa URL por defecto y espera a que el mock y PostgreSQL estén saludables. `ROSCO_WORDS_API_URL` puede sobrescribirse para conectar el Backend a otro servicio; su valor debe ser una URL accesible desde el contenedor del Backend, no `localhost`.

Para iniciar sólo el Backend, PostgreSQL y el mock con el perfil `app`:

```sh
docker compose --profile app up -d postgres rosco-words-mock backend
docker compose --profile app ps postgres rosco-words-mock backend
```

Desde el host, verificar la lista y luego iniciar una partida sin body:

```sh
curl.exe -i http://localhost:9002/api/palabra/lista
curl.exe -i -X POST http://localhost:9003/backend/partidas/rosco
```

El primer GET debe responder `200 OK` con un array JSON. El POST al Backend debe responder `201 Created` con la partida creada; las palabras de respuesta no se exponen.

Nota de verificación de DG-24: el contrato indica que el POST no lleva body, pero la implementación actual del controlador del Backend exige `IniciarPartidaRoscoRequest` como body y responde `500` si se omite. La alineación del controlador no forma parte del alcance de este cambio.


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
    int tiempoLimite // 20 segundos
) {}

public record PartidaTriviaDto(
    String idPartida,
    String categoria,
    String dificultad,
    int puntaje,
    PreguntaTriviaDto preguntaActual,
    String estadoPartida // EN_PROGRESO, COMPLETADA, TIEMPO_AGOTADO
) {}
```

#### Modelos Simétricos (TypeScript Angular):

```typescript
export type DificultadTrivia = 'FACIL' | 'MEDIA' | 'DIFICIL';
export type CategoriaTrivia = 'CIENCIA' | 'HISTORIA' | 'ENTRETENIMIENTO' | 'GEOGRAFIA' | 'CULTURA_GENERAL';
export type EstadoTrivia = 'EN_PROGRESO' | 'COMPLETADA' | 'TIEMPO_AGOTADO';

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
  tiempoLimite: number;
}

export interface PartidaTrivia {
  idPartida: string;
  categoria: CategoriaTrivia;
  dificultad: DificultadTrivia;
  puntaje: number;
  preguntaActual: PreguntaTrivia | null;
  estadoPartida: EstadoTrivia;
}
```

### 3.2. Endpoint BFF: Responder Pregunta de Trivia

- **Método HTTP:** `POST`
- **Ruta BFF:** `/bff/api/game/trivia/answer`
- **Ruta Gateway (Nginx):** `/api/game/trivia/answer`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>`

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.trivia;

public record ResponderTriviaDto(
    String idPartida,
    String idPregunta,
    String opcionSeleccionada,
    int tiempoRestante // segundos restantes para bonificación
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

---
## 4. Módulo: Cierre de Partida y Tabla de Posiciones (Leaderboard - HU 5 / DG-35)

- **Tickets Asociados:**
  - Frontend: `DG-36` (Pantalla de resumen de partida y componente visual de Leaderboard)
  - BFF: `DG-38` (Endpoint GET `/api/v1/ranking/top` o `/api/ranking/top` con datos consolidados)
  - Backend: `DG-37` (Consultas SQL indexadas en PostgreSQL para ranking semanal y global)
  - QA: `DG-39` (Validación de actualización de ranking y cierre de partida)

### 4.1. Endpoint BFF: Consultar Tabla de Posiciones (Top Leaderboard)

- **Método HTTP:** `GET`
- **Ruta BFF:** `/bff/api/ranking/top` (o `/bff/api/v1/ranking/top`)
- **Ruta Gateway (Nginx):** `/api/ranking/top`
- **Parámetros Query:**
  - `periodo`: `SEMANAL` (por defecto) o `GLOBAL`
  - `modo`: `TODOS` (por defecto), `ROSCO` o `TRIVIA`
  - `limit`: Entero (por defecto 10, máximo 50)
- **Seguridad:** Público / Opcional `Authorization: Bearer <JWT>` para enriquecer `posicionUsuarioActual`.
- **Códigos de Respuesta:**
  - `200 OK`: Lista de líderes y posición del usuario solicitante.
  - `400 Bad Request`: Parámetro de período o modo no reconocido.

#### DTOs Simétricos (Spring Boot Java 21):

```java
package com.dacs.bff.dto.ranking;

import java.time.LocalDateTime;
import java.util.List;

public record RankingEntryDto(
    int posicion,
    String idUsuario,
    String username,
    String avatarUrl,
    String avatarSet,
    String modoJuego, // TODOS, ROSCO, TRIVIA
    int puntaje,
    int aciertos,
    int totalPreguntas,
    LocalDateTime fechaRegistro
) {}

public record RankingLeaderboardDto(
    String periodo, // SEMANAL, GLOBAL
    String modoJuego, // TODOS, ROSCO, TRIVIA
    int totalJugadores,
    List<RankingEntryDto> topJugadores,
    RankingEntryDto posicionUsuarioActual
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
  username: string;
  avatarUrl: string;
  avatarSet: string;
  modoJuego: ModoJuegoRanking;
  puntaje: number;
  aciertos: number;
  totalPreguntas: number;
  fechaRegistro: string;
}

export interface RankingLeaderboard {
  periodo: PeriodoRanking;
  modoJuego: ModoJuegoRanking;
  totalJugadores: number;
  topJugadores: RankingEntry[];
  posicionUsuarioActual?: RankingEntry | null;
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
  "topJugadores": [
    {
      "posicion": 1,
      "idUsuario": "usr-alex-pixel",
      "username": "AlexPixel",
      "avatarUrl": "https://robohash.dark-gaming.com/AlexPixel?set=set1",
      "avatarSet": "set1",
      "modoJuego": "ROSCO",
      "puntaje": 2400,
      "aciertos": 24,
      "totalPreguntas": 25,
      "fechaRegistro": "2026-11-01T18:30:00"
    },
    {
      "posicion": 2,
      "idUsuario": "usr-cyber-queen",
      "username": "CyberQueen",
      "avatarUrl": "https://robohash.dark-gaming.com/CyberQueen?set=set2",
      "avatarSet": "set2",
      "modoJuego": "TRIVIA",
      "puntaje": 2150,
      "aciertos": 10,
      "totalPreguntas": 10,
      "fechaRegistro": "2026-11-01T20:15:00"
    },
    {
      "posicion": 3,
      "idUsuario": "usr-franky-retro",
      "username": "FrankyRetro",
      "avatarUrl": "https://robohash.dark-gaming.com/FrankyRetro?set=set3",
      "avatarSet": "set3",
      "modoJuego": "TODOS",
      "puntaje": 1980,
      "aciertos": 19,
      "totalPreguntas": 25,
      "fechaRegistro": "2026-11-02T08:45:00"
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
    "fechaRegistro": "2026-11-02T09:10:00"
  }
}
```

---
