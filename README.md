# DACS - Pasapalabra & Trivia

Proyecto integrador de Desarrollo de Aplicaciones Cliente Servidor (DACS). Esta guía permite que cada integrante prepare su propio equipo y ejecute la aplicación en desarrollo. Está pensada para Windows con Docker Desktop; al final se incluyen comandos manuales para macOS y Linux.

La configuración local usa Docker para PostgreSQL, Keycloak, Mailpit, pgAdmin, el conector y el proxy Nginx opcional. Backend, BFF y Angular se pueden ejecutar en el equipo anfitrión para favorecer el hot reload. Los bancos globales deben generarse desde el conector y persistirse en PostgreSQL desde el backend.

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

Java y Maven son necesarios si Backend y BFF se ejecutan localmente con `start-local.ps1`. Node.js y pnpm son necesarios para servir Angular localmente.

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

Instala el módulo compartido de DTOs en el repositorio Maven local. Backend, BFF y conector usan esta biblioteca:

```powershell
cd DtosCompartidos
mvn install -DskipTests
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

### 2.3. Iniciar PostgreSQL, Keycloak, pgAdmin y Conector

Desde la raíz:

```powershell
docker compose up -d postgres keycloak pgadmin conector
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

Para levantar solo la infraestructura sin Nginx, omite el perfil `local-https`. El conector estará disponible en `http://localhost:9002/conector`.

## 3. Iniciar Backend, BFF y frontend en Windows

Con Docker e infraestructura listos, abre PowerShell en la raíz y configura el acceso local de BFF a las llaves públicas de Keycloak. Esto evita que el BFF tenga que descubrirlas mediante el certificado HTTPS autofirmado; la validación del issuer sigue usando `https://pasapalabra.bet`.

```powershell
$env:SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI = "http://localhost:8080/auth/realms/pasapalabra/protocol/openid-connect/certs"
$env:MS_CONECTOR_URL = "http://localhost:9002/conector"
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
MS_CONECTOR_URL=http://localhost:9002/conector mvn spring-boot:run
cd ..
```

BFF:

```bash
cd bff
SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_JWK_SET_URI=http://localhost:8080/auth/realms/pasapalabra/protocol/openid-connect/certs mvn spring-boot:run
cd ..
```

Frontend:

```bash
cd frontend
pnpm exec ng serve --host 0.0.0.0 --port 4200
```

Después abre `https://pasapalabra.bet`.

### Alternativa: Backend y BFF en Docker

No se recomienda para desarrollo activo porque los cambios locales no usan hot reload. Si se elige el perfil Docker completo, el conector, Backend y BFF se construyen desde las fuentes:

```bash
docker compose --profile app --profile local-https up -d conector backend bff
```

Angular sigue ejecutándose en el equipo anfitrión. Inícialo desde `frontend/` con `pnpm exec ng serve --host 0.0.0.0 --port 4200`. No ejecutes también `start-local.ps1`, porque sus puertos ya estarán ocupados por los contenedores. El perfil `full` está disponible como alternativa, pero puede duplicar el arranque de Backend y BFF si se combina con `start-local.ps1`.

## 5. Accesos locales y credenciales de desarrollo

| Servicio | URL o conexión | Credenciales locales |
|---|---|---|
| Aplicación | `https://pasapalabra.bet` | Crear/iniciar sesión en Keycloak |
| Keycloak | `http://localhost:8080/auth` | Admin: `temp_admin` / `admin`; realm: `pasapalabra` |
| PostgreSQL | `localhost:5432`, base `dacs_db` | Usuario: `dacs_user`; clave: `dacs2026` |
| pgAdmin | `http://localhost:5050` | `admin@pasapalabra.bet` / `admin` |
| Mailpit | `http://localhost:8025` | Sin autenticación |

Son credenciales de desarrollo definidas en el Compose del proyecto; no deben reutilizarse en producción. Los correos de registro/verificación se pueden consultar en Mailpit.

## 6. Bancos y partidas persistidas

El conector consume las APIs externas y el backend persiste los bancos recibidos en PostgreSQL. Rosco y Trivia deben utilizar esos bancos persistidos. Si una API no responde o no devuelve datos válidos, el backend conserva el banco anterior y muestra una advertencia; si no existe banco anterior disponible, se usa el banco local del frontend como fallback. El botón **Generar nuevas partidas** solo reemplaza el banco global; no crea ni finaliza partidas personales.

## 7. Dependencia del conector

El conector es parte del Compose y se levanta con `docker compose up -d conector`. Expone `http://localhost:9002/conector`. Backend y conector deben ejecutarse en la arquitectura:

```text
BFF -> Backend -> Conector -> APIs externas
```

El BFF no debe llamar directamente al conector. Para el arranque local, configura `MS_CONECTOR_URL=http://localhost:9002/conector` en Backend y usa la URL interna `http://conector:9002/conector` si Backend se ejecuta en Docker.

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