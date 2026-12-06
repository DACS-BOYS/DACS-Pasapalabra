# DACS - Pasapalabra & Trivia

Proyecto integrador de Desarrollo de Aplicaciones Cliente Servidor (DACS). Esta guía permite que cada integrante prepare su propio equipo y ejecute la aplicación en desarrollo. Está pensada para Windows con Docker Desktop; al final se incluyen comandos manuales para macOS y Linux.

La configuración local usa Docker para PostgreSQL, Keycloak, Mailpit, pgAdmin y el proxy Nginx opcional. Backend, BFF y Angular se pueden ejecutar en el equipo anfitrión. El Rosco utiliza bancos estáticos locales: el frontend define `BANCO_PALABRAS_ROSCO` en `frontend/src/app/core/services/rosco.bank.ts` y el backend mantiene su equivalente en `BancoPalabrasRosco`.

Para comandos propios del frontend, consulta [frontend/README.md](./frontend/README.md).

## Requisitos

### Obligatorios

- Git para obtener el repositorio.
- Docker Desktop en Windows, o Docker Engine en macOS/Linux, con Docker Compose v2.
- Un navegador actualizado.

### Para ejecutar servicios de aplicación en el equipo

- JDK 21.
- Apache Maven 3.9 o posterior.
- Node.js compatible con Angular CLI 22: Node 22.22.3 o posterior dentro de 22.x, Node 24.15.0 o posterior dentro de 24.x, o Node 26 o posterior.
- pnpm 12.3.4, la versión declarada por el proyecto.
- PowerShell 5.1 o posterior para usar `start-local.ps1` en Windows.

Java y Maven no son necesarios en el equipo si se elige el perfil Docker `full` para Backend y BFF. Node.js y pnpm sí son necesarios para servir Angular localmente.

Antes de comenzar, confirma que estén disponibles:

```powershell
docker compose version
java -version
mvn -version
node --version
pnpm --version
```

La versión de pnpm debe ser `12.3.4`.

## 1. Obtener y preparar el repositorio

En cada equipo, clona el repositorio y entra a su carpeta:

```text
git clone https://github.com/DACS-BOYS/DACS-Pasapalabra.git
cd DACS-Pasapalabra
```

Instala las dependencias del frontend una vez:

```powershell
cd frontend
pnpm install --frozen-lockfile
cd ..
```

Si Corepack está disponible y todavía no tienes pnpm 12.3.4, puedes activarlo con:

```powershell
corepack enable
corepack prepare pnpm@12.3.4 --activate
```

No compartas entre equipos la carpeta `.local\dev-certs`; cada integrante debe generar su propio certificado local. Los logs de ejecución también son locales y no se necesitan para preparar otro equipo.

## 2. Preparar e iniciar la infraestructura Docker

### 2.1. Configurar el dominio local

La aplicación y Keycloak usan `pasapalabra.bet`. Para que ese dominio apunte al equipo local, agrega esta línea al archivo `hosts` del sistema:

```text
127.0.0.1 pasapalabra.bet
```

Ubicaciones habituales:

- Windows: `C:\Windows\System32\drivers\etc\hosts` (editar como administrador).
- macOS/Linux: `/etc/hosts`.

Esta entrada es local a cada equipo; no configura acceso desde otros dispositivos de la red.

### 2.2. Crear el certificado HTTPS de desarrollo

Nginx requiere un certificado con `pasapalabra.bet` como SAN. Desde la raíz del repositorio, crea una clave y un certificado por equipo.

En PowerShell:

```powershell
New-Item -ItemType Directory -Force .local\dev-certs | Out-Null
docker run --rm `
  --mount "type=bind,source=$((Get-Location).Path)\.local\dev-certs,target=/certs" `
  alpine:3.22 sh -c 'apk add --no-cache openssl >/dev/null && openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout /certs/pasapalabra.bet.key -out /certs/pasapalabra.bet.crt -subj "/CN=pasapalabra.bet" -addext "subjectAltName=DNS:pasapalabra.bet"'
```

En macOS/Linux:

```bash
mkdir -p .local/dev-certs
docker run --rm \
  --mount "type=bind,source=$(pwd)/.local/dev-certs,target=/certs" \
  alpine:3.22 sh -c 'apk add --no-cache openssl >/dev/null && openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout /certs/pasapalabra.bet.key -out /certs/pasapalabra.bet.crt -subj "/CN=pasapalabra.bet" -addext "subjectAltName=DNS:pasapalabra.bet"'
```

Los archivos quedan en `.local/dev-certs/`, excluidos de Git. Para evitar la advertencia del navegador, confía el archivo `.crt` en el almacén de certificados local del sistema/navegador. En Windows, para el usuario actual:

```powershell
certutil.exe -user -addstore Root .\.local\dev-certs\pasapalabra.bet.crt
```

Acepta la confirmación solo si generaste ese certificado en este equipo para el entorno local. El certificado no es para producción. Puede quitarse desde `certmgr.msc`, en **Entidades de certificación raíz de confianza > Certificados**.

### 2.3. Iniciar PostgreSQL, Keycloak y Nginx

Desde la raíz:

```powershell
docker compose up -d postgres keycloak pgadmin
docker compose --profile local-https up -d local-https
```

Keycloak inicia Mailpit como dependencia e importa el realm `pasapalabra` desde `docker/keycloak/pasapalabra-realm.json`. Espera a que los contenedores estén listos:

```powershell
docker compose ps
docker compose logs -f keycloak
```

Nginx escucha en los puertos 80 y 443, redirige HTTP a HTTPS y enruta:

- `/` a Angular en el puerto `4200` del equipo, con hot reload.
- `/api/` al BFF en `9001/bff/`.
- `/auth/` a Keycloak en la red Docker.

Para levantar solo la infraestructura sin Nginx, omite el perfil `local-https`.

## 3. Iniciar Backend, BFF y frontend en Windows

Con Docker e infraestructura listos, abre PowerShell en la raíz y configura el acceso local de BFF a las llaves públicas de Keycloak. Esto evita que el BFF tenga que descubrirlas mediante el certificado HTTPS autofirmado; la validación del issuer sigue usando `https://pasapalabra.bet`.

```powershell
$env:SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI = "http://localhost:8080/auth/realms/pasapalabra/protocol/openid-connect/certs"
.\start-local.ps1
```

El lanzador abre terminales separadas para:

| Servicio | Puerto |
|---|---:|
| Backend | 9003 |
| BFF | 9001 |
| Angular | 4200 |

Angular escucha en `0.0.0.0:4200` para que el contenedor Nginx llegue al equipo anfitrión. La configuración permite el host `pasapalabra.bet` y mantiene activa la validación de hosts.

Los logs se guardan en `logs\dev-start\`. Para revisar el inicio del proxy y Keycloak:

```powershell
docker compose --profile local-https logs --tail=100 local-https keycloak
```

El lanzador no inicia ni detiene Docker. Comprueba PostgreSQL y Keycloak antes de abrir las terminales; también detecta puertos ocupados. No lo ejecutes junto con el perfil `full` de Docker, ya que ambos modos intentarían usar los mismos puertos.

Para verificar dependencias y puertos sin abrir servicios:

```powershell
.\start-local.ps1 -ValidateOnly
```

## 4. Iniciar manualmente en macOS/Linux

El lanzador `start-local.ps1` es para Windows. En macOS/Linux, mantén una terminal por servicio y ejecuta estos comandos desde la raíz del repositorio.

Backend:

```bash
cd backend
mvn spring-boot:run
```

BFF:

```bash
cd bff
SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://localhost:8080/auth/realms/pasapalabra/protocol/openid-connect/certs mvn spring-boot:run
```

Frontend:

```bash
cd frontend
pnpm exec ng serve --host 0.0.0.0 --port 4200
```

Después abre `https://pasapalabra.bet`.

### Alternativa: Backend y BFF en Docker

El perfil `full` ejecuta Backend y BFF en contenedores. Para usarlos junto con Nginx, desde la raíz:

```bash
docker compose --profile full --profile local-https up -d
```

Angular sigue ejecutándose en el equipo anfitrión. Inícialo desde `frontend/` con `pnpm exec ng serve --host 0.0.0.0 --port 4200`. No ejecutes también `start-local.ps1`, porque sus puertos ya estarán ocupados por los contenedores.

## 5. Accesos locales y credenciales de desarrollo

| Servicio | URL o conexión | Credenciales locales |
|---|---|---|
| Aplicación | `https://pasapalabra.bet` | Crear/iniciar sesión en Keycloak |
| Keycloak | `http://localhost:8080/auth` | Admin: `temp_admin` / `admin`; realm: `pasapalabra` |
| PostgreSQL | `localhost:5432`, base `dacs_db` | Usuario: `dacs_user`; clave: `dacs2026` |
| pgAdmin | `http://localhost:5050` | `admin@pasapalabra.bet` / `admin` |
| Mailpit | `http://localhost:8025` | Sin autenticación |

Son credenciales de desarrollo definidas en el Compose del proyecto; no deben reutilizarse en producción. Los correos de registro/verificación se pueden consultar en Mailpit.

## 6. Banco local del Rosco

El Rosco no depende de un servicio externo: el banco del frontend y su equivalente local del backend mantienen las mismas letras, respuestas y definiciones. COMPLETO usa las 25 entradas y REDUCIDO selecciona 13 al azar conservando el orden canónico.

## 7. Dependencia del conector

En este checkout no hay un servicio `conector/`. El BFF tiene por defecto `MS_CONECTOR_URL=http://localhost:9002/conector`, pero ningún servicio del proyecto ocupa ese puerto ni implementa el conector. Por lo tanto, los endpoints del BFF que necesiten el conector no estarán disponibles hasta ejecutar un conector compatible. Si se dispone de uno, configura `MS_CONECTOR_URL` antes de iniciar el BFF.

## 8. Diagnóstico y apagado

- **Nginx muestra `502 Bad Gateway` en `/`:** inicia Angular en el puerto `4200` y comprueba que escuche en `0.0.0.0`, no solo en `localhost`. Revisa `docker compose --profile local-https logs --tail=100 local-https`.
- **El navegador muestra `NET::ERR_CERT_AUTHORITY_INVALID`:** confía el certificado local `.crt` como se explica arriba. No compartas la clave `.key`.
- **El navegador no resuelve `pasapalabra.bet`:** confirma la línea del archivo `hosts` y vuelve a abrir el navegador.
- **Un servicio no inicia:** revisa las terminales y `logs\dev-start\`; verifica que los puertos de la tabla estén libres.
- **PostgreSQL rechaza la conexión:** comprueba `docker compose ps` y `docker compose logs postgres`. El puerto `5432` debe corresponder al contenedor del proyecto.

Para detener solo el proxy:

```powershell
docker compose stop local-https
```

Para detener la infraestructura y los contenedores activos del proyecto:

```powershell
docker compose --profile local-https --profile full down
```

`down` conserva los volúmenes de datos. No agregues `-v` salvo que quieras borrar también los datos persistidos de PostgreSQL y pgAdmin.