# Contratos de Integración de API (Contract-First)

Este documento define los contratos formales simétricos entre el Frontend (Angular), el Backend For Frontend (BFF) y los Microservicios.

---

## 1. Módulo: Perfil de Jugador y Avatar (HU 1 / DG-16)

- **Tickets Asociados:**
  - Frontend: `DG-17` (Desarrollado en Angular)
  - BFF: `DG-18` (Spring Boot Java 21)
  - Conector: `DG-19` (Cliente OpenFeign a RoboHash)
  - QA: `DG-20` (Validación funcional Gherkin)

### 1.1. Endpoint BFF: Obtener Perfil del Jugador Autenticado

- **Método HTTP:** `GET`
- **Ruta BFF:** `/bff/api/player/profile`
- **Ruta Gateway (Nginx):** `/api/player/profile`
- **Seguridad:** Requiere cabecera `Authorization: Bearer <JWT>` (Keycloak) con rol `ROLE_USER` o `ROLE_ADMIN`.
- **Códigos de Respuesta:**
  - `200 OK`: Perfil y estadísticas obtenidos exitosamente.
  - `401 Unauthorized`: Petición anónima o token JWT expirado/inválido.
  - `404 Not Found`: Usuario no registrado en base de datos.

#### DTO Simétrico (Spring Boot Java 21):

```java
package com.dacs.bff.dto;

import java.util.List;

public record UserStatsDto(
    int partidasJugadas,
    int partidasGanadas,
    int puntajeAcumulado,
    Integer posicionRankingSemanal,
    Integer posicionRankingGlobal
) {}

public record UserProfileDto(
    String idUsuario,
    String username,
    String email,
    String avatarUrl,
    String avatarSet,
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

export interface UserProfile {
  idUsuario: string;
  username: string;
  email?: string;
  avatarUrl: string;
  avatarSet: AvatarSet;
  roles: string[];
  stats: UserStats;
}
```

#### Ejemplo de Carga JSON (Payload 200 OK):

```json
{
  "idUsuario": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
  "username": "jugador1",
  "email": "jugador1@pasapalabra.bet",
  "avatarUrl": "https://robohash.dark-gaming.com/jugador1?set=set1",
  "avatarSet": "set1",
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

### 1.2. Sets de Avatar Soportados (RoboHash)

| Set | Nombre Visual | Descripción |
| :--- | :--- | :--- |
| `set1` | Robots | Autómatas retro clásicos |
| `set2` | Monstruos | Criaturas fantásticas pixel-friendly |
| `set3` | Disembodied Heads | Cabezas flotantes / Aliens |
| `set4` | Gatitos | Felinos espaciales |

---
