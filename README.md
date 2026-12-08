# DACS - Pasapalabra & Trivia

Proyecto integrador de Desarrollo de Aplicaciones Cliente Servidor (DACS). Esta guía permite que cada integrante prepare su propio equipo y ejecute la aplicación en desarrollo. Está pensada para Windows con Docker Desktop; al final se incluyen comandos manuales para macOS y Linux.

La configuración local usa Docker para PostgreSQL, Keycloak, Mailpit, pgAdmin, el conector y el proxy Nginx opcional. Backend, BFF y Angular se pueden ejecutar en el equipo anfitrión para favorecer el hot reload. Los bancos globales deben generarse desde el conector y persistirse en PostgreSQL desde el backend.

**Si ya tienes Keycloak en este proyecto, antes de ejecutar cualquier `docker compose up` lee la migración de la sección 2.3.** El nuevo volumen puede ocultar la base anterior al recrear el contenedor; importar el realm no recupera usuarios existentes.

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

Antes de comenzar, confirma que estén disponibles (si aún no tienes pnpm, actívalo en la sección 1):

```powershell
docker compose version
java -version
mvn -version
node --version
```

La versión de pnpm debe ser `12.3.4`.

## 1. Obtener y preparar el repositorio

En cada equipo, clona el repositorio y entra a su carpeta:

```text
git clone https://github.com/DACS-BOYS/DACS-Pasapalabra.git
cd DACS-Pasapalabra
```

Si Corepack está disponible y todavía no tienes pnpm 12.3.4, actívalo antes de instalar el frontend:

```powershell
corepack enable
corepack prepare pnpm@12.3.4 --activate
pnpm --version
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

Keycloak usa `dev-file` en el volumen Docker `dacs_keycloak_data`, solo para desarrollo. En instalaciones nuevas persiste usuarios y configuración entre recreaciones y `down` sin `-v`. El JSON del realm se importa si el realm no existe; no reemplaza ni respalda datos. Por defecto Compose usa Keycloak `26.8.2` fijado por digest; la etiqueta existe en el registro oficial. `KEYCLOAK_IMAGE` permite seleccionar el ID exacto anterior. No actualices una instalación existente sin decisión explícita, respaldo recuperable y planificación.

#### Antes de aplicar Compose a un Keycloak existente

**No ejecutes `up`, `down` ni elimines el contenedor anterior antes de respaldar y migrar.** Incluso `up conector` puede recrearlo y ocultar la base anterior. El JSON del realm no restaura usuarios.

La migración automatizada sirve exclusivamente para el `dacs-keycloak` del proyecto Compose actual, con `dev-file` en `/opt/keycloak/data/h2` sin montajes en esa ruta, sus ancestros o descendientes. Si usas otra base, ruta, configuración de base personalizada, propietarios diferentes, archivos especiales o metadatos especiales, **detente** y usa una migración administrada. No cambies el proyecto Compose, imagen ni configuración durante la operación. Requiere Python 3, Docker Compose v2 y una imagen `alpine:3.22` ya disponible localmente.

Reserva una ventana sin escritores ni otros comandos Docker/Compose concurrentes. La carpeta padre del respaldo debe existir, ser privada y estar fuera del repositorio; el respaldo contendrá datos sensibles. En macOS/Linux el programa exige que ese padre no permita acceso a grupo ni otros. En Windows, **verifica previamente las ACL del padre**: Python no las verifica automáticamente; `--confirm-private-acl` afirma que tú lo hiciste. El directorio de respaldo debe ser nuevo para migración. Conserva otra copia independiente y la imagen original; no elimines volúmenes ni respaldos.

**Advertencia:** el programa detiene Keycloak y solo copia H2 si Docker informa salida `0`; si informa otra salida, se detiene aunque pudiera tratarse de una terminación legítima. No fuerces el procedimiento ni copies una base posiblemente inconsistente. Ante cualquier fallo, conserva el contenedor, el respaldo y los recursos de la operación; no ejecutes `up` manualmente. El helper y volumen tienen nombres únicos que el programa imprime; no borra recursos preexistentes.

Desde la raíz, en PowerShell 5 o PowerShell Core:

```powershell
$backupDir = Read-Host 'Ruta NUEVA de respaldo dentro de un directorio padre privado'
python .\docker\keycloak\safe_migration.py migrate --backup-dir $backupDir --confirm-private-acl
```

En Bash, desde la raíz:

```bash
read -r -p 'Ruta NUEVA de respaldo dentro de un directorio padre privado: ' backupDir
python3 docker/keycloak/safe_migration.py migrate --backup-dir "$backupDir" --confirm-private-acl
```

No ejecutes comandos posteriores si el programa devuelve error. Comprueba y conserva su salida y `migration.json`: identifica imagen exacta, proyecto y volumen seleccionado. El programa comprueba cada operación Docker, colisiones, propietarios, salida de detención y hashes de todos los archivos copiados antes de ejecutar Compose con la imagen original y el overlay. Después comprueba que Docker informa el contenedor en ejecución con la imagen y el volumen H2 esperados; esto no verifica salud HTTP, realm ni usuarios. `up` puede recrear el contenedor original. Si `up` o la verificación posterior fallan, la operación ya pudo cambiar el contenedor: no hay reversión automática; conserva todos los datos e investiga antes de continuar.

##### Recuperación desde el respaldo

Restaurar vuelve al momento del respaldo: si hubo escrituras posteriores, conserva el volumen anterior. Verifica que la imagen original siga disponible localmente y conserva el respaldo intacto, incluido `migration.json`. Puede restaurarse aunque el contenedor original ya no exista. Si todavía existe, el programa exige que pertenezca al mismo proyecto y use la misma imagen, y que H2 esté exclusivamente en un volumen nombrado y no anónimo; rechaza capa escribible, bind mounts y montajes superpuestos para evitar perder datos al recrearlo. Si no se cumplen esas condiciones, detente y conserva el contenedor y sus datos mediante un procedimiento administrado. Un contenedor existente detenido con error puede restaurarse porque se usa el respaldo verificado, no su base. Para restaurar al mismo proyecto con otro volumen nuevo, después de verificar las ACL:

```powershell
python .\docker\keycloak\safe_migration.py restore --backup-dir $backupDir --confirm-private-acl
```

```bash
python3 docker/keycloak/safe_migration.py restore --backup-dir "$backupDir" --confirm-private-acl
```

La restauración valida el respaldo antes de detener Keycloak y compara nuevamente todos los hashes antes de `up`. Si falla, **detente**; no borres ni reinicialices ningún volumen. Las pruebas son sintéticas y no validan una recuperación H2 real.

Después de migrar o restaurar, conserva la imagen, el volumen y el proyecto que informó el programa. En todas las terminales define `KEYCLOAK_IMAGE` con ese ID y `KEYCLOAK_RECOVERY_VOLUME` con ese volumen, y usa **siempre** `docker compose -f docker-compose.yml -f docker/keycloak/compose-restore.yml` para cualquier comando Compose de este proyecto. Sin el overlay se montaría otro volumen; no ejecutes `down -v`. Separa cualquier actualización de imagen de la migración.

Por ejemplo, después de un resultado exitoso, carga exactamente los valores informados en la terminal:

```powershell
$env:KEYCLOAK_IMAGE = Read-Host 'ID sha256 de imagen informado'
$env:KEYCLOAK_RECOVERY_VOLUME = Read-Host 'Volumen informado'
```

```bash
read -r -p 'ID sha256 de imagen informado: ' KEYCLOAK_IMAGE
read -r -p 'Volumen informado: ' KEYCLOAK_RECOVERY_VOLUME
export KEYCLOAK_IMAGE KEYCLOAK_RECOVERY_VOLUME
```

Comprueba ambos valores y el proyecto antes de usar Compose; el programa no los establece en la terminal que lo invocó.

#### Arranque

Solo para una instalación **nueva, sin datos anteriores ni migración**, desde la raíz. Para una instalación migrada usa siempre el overlay y variables indicados arriba; no uses estos comandos sin él:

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

El lanzador no inicia ni detiene Docker. Comprueba que existen los ejecutables Java, Maven, Node y pnpm, **pero no verifica sus versiones**: contrástalas manualmente con los requisitos anteriores. Comprueba conectividad TCP a PostgreSQL y Keycloak y puertos locales de aplicación antes de abrir terminales; esto no verifica salud HTTP ni integración. En cada inicio real ejecuta `mvn clean install -DskipTests` para los DTOs con la configuración Maven vigente (incluido su repositorio local); si falla, no abre terminales. No lo ejecutes junto con el perfil `full` de Docker, ya que ambos modos intentarían usar los mismos puertos.

Para verificar dependencias y puertos sin abrir servicios:

```powershell
.\start-local.ps1 -ValidateOnly
```

Esta comprobación no instala ni modifica artefactos Maven, pero escribe el log local del lanzador. La disponibilidad del conector es un aviso, no una condición obligatoria.

Para probar el lanzador sin iniciar servicios ni ejecutar Maven real:

```powershell
.\tests\start-local.tests.ps1
```

Las pruebas opcionales `.\tests\keycloak-volume-smoke.ps1` (PowerShell) y `bash tests/keycloak-volume-smoke.sh` (Bash, desde la raíz) necesitan Docker y la imagen `alpine:3.22` ya disponible. Copian y restauran datos sintéticos entre recursos Docker aislados y eliminan solo los recursos que crean; la prueba PowerShell también comprueba que Compose arranca con un ID de imagen exacto. No prueban la recuperación de una base Keycloak real.

La suite `python -m unittest discover -s tests -p test_keycloak_safe_migration.py` inyecta fallos sin usar Docker real. Para incluir la copia sintética mediante un volumen auxiliar Docker aislado, define `DACS_SAFE_MIGRATION_DOCKER_SMOKE=1` antes de ejecutarla; necesita `alpine:3.22` local. El `up` de esa prueba está simulado.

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

### Alternativa: Backend y BFF en Docker (stack completo)

No se recomienda para desarrollo activo porque los cambios locales no usan hot reload. Los comandos siguientes son solo para instalaciones nuevas; tras una migración agrega el overlay (`-f docker-compose.yml -f docker/keycloak/compose-restore.yml`) y variables obligatorios indicados en la sección 2.3. `docker compose up -d` ya levanta todo el stack (`postgres`, `pgadmin`, `mailpit`, `keycloak`, `conector`, `backend` y `bff`) sin requerir `--profile app` ni `--profile full`, construyendo el conector, Backend y BFF desde las fuentes:

```bash
docker compose up -d
```

Si además necesitas levantar el proxy Nginx local (solo cuando no exista un Nginx externo ocupando los puertos `80`/`443`), agrega `--profile local-https`:

```bash
docker compose --profile local-https up -d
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
Los puertos publicados y el servidor Angular pueden ser accesibles desde otras máquinas según la red y el firewall; usa una red confiable y restringe el acceso. Las credenciales de desarrollo no protegen una exposición pública.

## 6. Bancos y partidas persistidas

El conector consume las APIs externas y el backend persiste los bancos recibidos en PostgreSQL. Rosco y Trivia deben utilizar esos bancos persistidos. Si una API no responde o no devuelve datos válidos, el backend conserva el banco anterior y muestra una advertencia; si no existe banco anterior disponible, se usa el banco local del frontend como fallback. El botón **Generar nuevas partidas** solo reemplaza el banco global; no crea ni finaliza partidas personales.

## 7. Dependencia del conector

El conector es parte del Compose. Inícialo respetando la configuración y el overlay de Keycloak de tu instalación, como se explica en la sección 2.3. Expone `http://localhost:9002/conector`. Backend y conector deben ejecutarse en la arquitectura:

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
docker compose --profile local-https down
```

`down` no borra volúmenes: conserva los datos persistidos. No agregues `-v` salvo que quieras borrar también los datos persistidos de PostgreSQL, pgAdmin y Keycloak.