# dacs-bff — Clase 4 (Keycloak)

Apunte: [docs/apunte-alumnos-clase-4.md](docs/apunte-alumnos-clase-4.md)

Guía: [docs/guia-docente-clase-4.md](docs/guia-docente-clase-4.md)

Keycloak emite el access token. El frontend (cliente público, PKCE) lo manda
en `Authorization`. El BFF y dacs-backend lo validan contra el mismo realm.

```
Keycloak  access token (realm dacs, roles ROLE-A / ROLE-B)
   → Angular
   → nginx /api
   → BFF :9001     GET de alumnos: ROLE-A y ROLE-B; el resto: ROLE-A
   → backend :9003 la misma división, con el Bearer reenviado
```

`KEYCLOAK_ISSUER_URI` tiene que ser igual al claim `iss` del token.
Por defecto: `http://localhost:8080/auth/realms/dacs`.

Público: `/api/ping`.
`GET /api/alumno`: `ROLE-A` y `ROLE-B`.
`POST`, `PUT` y `DELETE /api/alumno`: solo `ROLE-A`.
