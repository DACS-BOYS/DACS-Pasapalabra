# DACS - Pasapalabra & Trivia

Proyecto integrador de Desarrollo de Aplicaciones Cliente Servidor (DACS).

## Requisitos previos

- Docker y Docker Compose
- Java 21 (JDK) y Apache Maven 3.9+
- Node.js (v20+) y pnpm (gestor obligatorio para el frontend)

---

## 1. Infraestructura Base (PostgreSQL, pgAdmin y Keycloak)

Desde la raíz del repositorio, iniciar los servicios con Docker Compose:

```bash
docker compose up -d postgres keycloak pgadmin
```

Accesos:
- PostgreSQL 16: `localhost:5432` (base: `dacs_db`, usuario: `dacs_user`, pass: `dacs2025`)
- pgAdmin 4: `http://localhost:5050` (correo: `admin@pasapalabra.bet`, pass: `admin`)
- Keycloak SSO: `http://localhost:8080/auth` (admin: `temp_admin`, pass: `admin`, realm: `pasapalabra`)

---

## 2. Microservicios Backend (Spring Boot Java 21)

Ejecución local en desarrollo (terminal o IDE):

### BFF (Backend For Frontend - Puerto 9001)
```bash
cd bff
mvn spring-boot:run
```

### Backend (Dominio y Persistencia - Puerto 9003)
```bash
cd backend
mvn spring-boot:run
```

Nota: Para levantar todo el backend contenerizado con Docker en lugar del IDE local, ejecutar `docker compose --profile full up -d`.

---

## 3. Frontend (Angular)

El proyecto utiliza estrictamente `pnpm`:

```bash
cd frontend
pnpm install
pnpm start
```

La aplicación estará disponible en `http://localhost:4200`.

Para compilar la versión de producción:
```bash
pnpm run build
```

---

## 4. Proxy Inverso y Dominio Local (Nginx)

El tráfico unificado se atiende bajo el dominio local `https://pasapalabra.bet`. El proxy Nginx se gestiona de forma externa al repositorio:
- Redirige `/auth/` hacia Keycloak (`localhost:8080`).
- Redirige `/api/` hacia el BFF (`localhost:9001/bff/`).
- Sirve los archivos estáticos de Angular compilados en `frontend/dist/dacs-pasapalabra/browser/`.

Para registrar rutas locales específicas de tu máquina (ubicación de Nginx, alias o puertos personales), copia `DEVELOPER_LOCAL.example.md` como `DEVELOPER_LOCAL.md` (archivo privado ignorado por Git).
