# Conector - APIs externas

El conector es el microservicio encargado de comunicarse con las APIs públicas:

- Random Words: `https://random-words-api.vercel.app/word`
- Open Trivia Database: `https://opentdb.com/api.php`

El backend consume el conector mediante OpenFeign. El BFF no debe llamar directamente al conector.

## Requisitos

- Docker Desktop o Docker Engine con Compose v2.
- JDK 21 y Maven 3.9 si se ejecuta fuera de Docker.
- Si se ejecuta fuera de Docker, la biblioteca compartida `DtosCompartidos` instalada en el repositorio Maven local.

## Ejecutar desde Docker

Desde la raíz del repositorio. La imagen construye los DTOs y el conector dentro de Docker: no requiere Java ni Maven locales. Compose también inicia PostgreSQL, Keycloak y Mailpit como dependencias; si ya existe Keycloak, sigue primero la migración segura de [../README.md](../README.md#23-iniciar-postgresql-keycloak-pgadmin-y-conector). Los comandos siguientes son solo para instalaciones nuevas: después de migrar, agrega siempre el overlay y las variables indicadas en esa guía o podrías montar otro volumen.

```powershell
docker compose up -d --build conector
docker compose ps conector
curl -i http://localhost:9002/conector/metrics/health
```

Las APIs de palabras y trivia necesitan conectividad externa y pueden fallar o estar limitadas; la disponibilidad del contenedor no garantiza su respuesta. En Windows PowerShell, usa `curl.exe` si `curl` es un alias.

Endpoints principales:

- `GET /conector/api/palabra` obtiene una palabra.
- `GET /conector/api/palabra/lista` obtiene el conjunto recolectado para el Rosco.
- `GET /conector/api/trivia?amount=10&type=multiple` obtiene preguntas de OpenTDB.
- `GET /conector/metrics/health` verifica el estado del conector.

## Ejecutar localmente

Desde la raíz, si se ejecuta con Maven:

```powershell
mvn -f DtosCompartidos/pom.xml install -DskipTests
mvn -f conector/pom.xml spring-boot:run
```

Puerto local predeterminado: `9002`.
