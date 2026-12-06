# Conector - APIs externas

El conector es el microservicio encargado de comunicarse con las APIs públicas:

- Random Words: `https://random-words-api.vercel.app/word`
- Open Trivia Database: `https://opentdb.com/api.php`

El backend consume el conector mediante OpenFeign. El BFF no debe llamar directamente al conector.

## Requisitos

- Docker Desktop o Docker Engine con Compose v2.
- JDK 21 y Maven 3.9 si se ejecuta fuera de Docker.
- La biblioteca compartida `DtosCompartidos` instalada en Maven local.

## Ejecutar desde Docker

Desde la raíz del repositorio:

```powershell
mvn -f DtosCompartidos/pom.xml install -DskipTests
docker compose up -d --build conector
docker compose ps conector
curl.exe -i http://localhost:9002/conector/api/palabra/lista
curl.exe -i "http://localhost:9002/conector/api/trivia?amount=10&type=multiple"
```

Endpoints principales:

- `GET /conector/api/palabra` obtiene una palabra.
- `GET /conector/api/palabra/lista` obtiene el conjunto recolectado para el Rosco.
- `GET /conector/api/trivia?amount=10&type=multiple` obtiene preguntas de OpenTDB.
- `GET /conector/metrics/health` verifica el estado del conector.

## Ejecutar localmente

El Dockerfile puede construirlo, por lo que no es necesario generar el JAR manualmente para usar Compose.

Si se ejecuta con Maven:

```powershell
cd DtosCompartidos
mvn install -DskipTests
cd ..\conector
mvn spring-boot:run
```

Puerto local predeterminado: `9002`.
