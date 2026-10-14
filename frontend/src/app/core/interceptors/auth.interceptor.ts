import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { KeycloakService } from '../services/keycloak.service';

/**
 * Interceptor HTTP funcional para propagar el token Bearer JWT hacia el BFF (/api/*).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const keycloakService = inject(KeycloakService);

  const isApiRequest =
    req.url.startsWith('/api') ||
    req.url.startsWith('api/') ||
    (Boolean(environment.apiUrl) && req.url.startsWith(environment.apiUrl));

  // No interceptar peticiones fuera de la API ni sobreescribir cabeceras Authorization preexistentes
  if (!isApiRequest || !keycloakService.isLoggedIn() || req.headers.has('Authorization')) {
    return next(req);
  }

  return from(keycloakService.getToken()).pipe(
    switchMap((token) => {
      if (token) {
        const authReq = req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        });
        return next(authReq);
      }
      return next(req);
    })
  );
};
