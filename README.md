# DACS - Pasapalabra & Trivia

Proyecto integrador de Desarrollo de Aplicaciones Cliente Servidor (DACS).
Esta guía permite levantar la aplicación completa (**Frontend, BFF, Backend, Conector, PostgreSQL, Keycloak, Nginx y Mailpit**) mediante contenedores Docker en un equipo nuevo.

## Requisitos

Solo necesitas tener instalado en tu equipo:

* **Git**

* **Docker Desktop** (Windows/macOS) o **Docker Engine** (Linux) con **Docker Compose v2**

* **Un navegador web actualizado**

*(No es necesario instalar Java, Maven, Node.js ni pnpm en el equipo anfitrión, ya que todo se compila y ejecuta dentro de Docker).*

## 1. Clonar el repositorio

```bash
git clone https://github.com/DACS-BOYS/DACS-Pasapalabra.git
cd DACS-Pasapalabra
```

## 2. Configurar dominio local y certificado HTTPS (Nginx)

La aplicación y Keycloak operan bajo el dominio local `pasapalabra.bet` con HTTPS a través de Nginx. Estos pasos se realizan **una única vez por equipo**.

### 2.1. Agregar el dominio al archivo `hosts`

Agrega la siguiente línea al final del archivo `hosts` de tu sistema operativo:

```text
127.0.0.1 pasapalabra.bet
```

* **Windows:** `C:\Windows\System32\drivers\etc\hosts` *(abrir el bloc de notas o editor como Administrador)*

* **macOS / Linux:** `/etc/hosts` *(editar con `sudo`)*

### 2.2. Generar y confiar en el certificado local

Desde la raíz del proyecto, genera el certificado autofirmado en `.local/dev-certs/` (carpeta ignorada por Git):

**En Windows (PowerShell):**

```powershell
New-Item -ItemType Directory -Force .local\dev-certs | Out-Null
docker run --rm `
  --mount "type=bind,source=$((Get-Location).Path)\.local\dev-certs,target=/certs" `
  alpine:3.22 sh -c 'apk add --no-cache openssl >/dev/null && openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout /certs/pasapalabra.bet.key -out /certs/pasapalabra.bet.crt -subj "/CN=pasapalabra.bet" -addext "subjectAltName=DNS:pasapalabra.bet"'
```

Para evitar advertencias de seguridad en el navegador en Windows, instala el certificado en el almacén de confianza del usuario:

```powershell
certutil.exe -user -addstore Root .\.local\dev-certs\pasapalabra.bet.crt
```

**En macOS / Linux (Bash):**

```bash
mkdir -p .local/dev-certs
docker run --rm \
  --mount "type=bind,source=$(pwd)/.local/dev-certs,target=/certs" \
  alpine:3.22 sh -c 'apk add --no-cache openssl >/dev/null && openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout /certs/pasapalabra.bet.key -out /certs/pasapalabra.bet.crt -subj "/CN=pasapalabra.bet" -addext "subjectAltName=DNS:pasapalabra.bet"'
```

*(En macOS/Linux puedes importar `.local/dev-certs/pasapalabra.bet.crt` en el llavero/navegador o simplemente aceptar la advertencia de certificado autofirmado al entrar).*

## 3. Levantar toda la aplicación

Ejecuta el siguiente comando en la raíz del proyecto para construir las imágenes (Frontend, BFF, Backend, Conector) y levantar toda la infraestructura junto con el proxy Nginx:

```bash
docker compose --profile local-https up -d --build
```

### ¿Qué ocurre automáticamente al iniciar?

* **Keycloak:** Crea su volumen local e importa automáticamente la configuración del realm `pasapalabra` desde `docker/keycloak/pasapalabra-realm.json` (roles, clientes y configuración base listos para usar).

* **Nginx:** Escucha en los puertos `80` y `443`, redirige HTTP a HTTPS y enruta:

  * `/` $\rightarrow$ Frontend (Angular)

  * `/api/` $\rightarrow$ BFF

  * `/auth/` $\rightarrow$ Keycloak

* **Arquitectura interna:** `Frontend -> Nginx -> BFF -> Backend -> Conector -> APIs externas`.

Puedes verificar que todos los contenedores estén corriendo correctamente con:

```bash
docker compose --profile local-https ps
```

*(Keycloak puede demorar entre 20 y 40 segundos en terminar de iniciar la primera vez).*

## 4. Accesos y credenciales

Una vez levantados los servicios, ingresa a **`https://pasapalabra.bet`** y registra un nuevo usuario desde la pantalla de login de Keycloak.

| Servicio | URL | Credenciales por defecto |
| --- | --- | --- |
| **Aplicación Web** | `https://pasapalabra.bet` | Registro de usuario nuevo en Keycloak |
| **Consola Keycloak** | `http://localhost:8080/auth/admin` | Admin: `temp_admin` / `admin` *(Realm: `pasapalabra`)* |
| **Mailpit (Correos)** | `http://localhost:8025` | Sin autenticación *(aquí llegan los mails de verificación)* |
| **pgAdmin** | `http://localhost:5050` | `admin@pasapalabra.bet` / `admin` |
| **PostgreSQL** | `localhost:5432` | DB: `dacs_db` \| User: `dacs_user` \| Pass: `dacs2026` |

### Cómo habilitar el panel de administración (`ROLE_ADMIN`)

Por defecto, los usuarios que se registran en la aplicación tienen permisos de jugador estándar. Para acceder al panel de administración (generar nuevas partidas globales y consultar las partidas del día), debes asignar el rol de administrador a tu usuario:

1. Ingresa a la consola de administración de Keycloak en **`http://localhost:8080/auth/admin`** con el usuario `temp_admin` y contraseña `admin`.
2. En el menú superior izquierdo, asegúrate de tener seleccionado el realm **`pasapalabra`**.
3. Ve a **Users** en el menú lateral y haz clic sobre el usuario que creaste en la app.
4. Entra a la pestaña **Role mapping**, haz clic en **Assign role**, selecciona **`ROLE_ADMIN`** y confirma.
5. Vuelve a `https://pasapalabra.bet` (cierra sesión y vuelve a iniciarla si ya estabas logueado para refrescar el token) y podrás entrar desde el menú de la interfaz o navegando directamente a **`https://pasapalabra.bet/admin`**.

> **Nota sobre los bancos de preguntas:** El backend obtiene los bancos de Rosco y Trivia desde el conector y los guarda en PostgreSQL. Si alguna API externa no responde, el sistema utiliza automáticamente un banco local de respaldo.

## 5. Apagado y limpieza

* **Detener los contenedores** (mantiene los usuarios creados en Keycloak y los datos en PostgreSQL):

  ```bash
  docker compose --profile local-https down
  ```

* **Reiniciar desde cero** (borra volúmenes, base de datos y vuelve a importar el `pasapalabra-realm.json` limpio):

  ```bash
  docker compose --profile local-https down -v
  ```

## Solución rápida de problemas

* **El navegador no encuentra `pasapalabra.bet`:** Revisa que la línea `127.0.0.1 pasapalabra.bet` esté guardada correctamente en el archivo `hosts` y reinicia el navegador.

* **Error `502 Bad Gateway` al entrar:** Algún contenedor (especialmente Keycloak o el BFF) todavía está terminando de arrancar. Espera unos segundos o revisa su estado con `docker compose logs -f keycloak bff backend frontend`.

* **Advertencia de certificado inválido (`NET::ERR_CERT_AUTHORITY_INVALID`):** Asegúrate de haber ejecutado el comando `certutil` (en Windows) o haz clic en *"Configuración avanzada -> Continuar a pasapalabra.bet"* en tu navegador.