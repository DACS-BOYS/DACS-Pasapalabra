import { inject } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { KeycloakService } from '../services/keycloak.service';

/**
 * Guard funcional de 3 capas para proteger rutas según autenticación y roles (ROLE_USER, ROLE_ADMIN).
 *
 * Capa 1: Verificación de sesión activa mediante Keycloak SSO.
 * Capa 2: Verificación de roles en el Router de Angular con redirección a /unauthorized.
 * Capa 3: La API/BFF valida a nivel de recurso retornando 401/403.
 */
export const roleGuard: CanActivateFn = async (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
): Promise<boolean | UrlTree> => {
  const keycloakService = inject(KeycloakService);
  const router = inject(Router);

  // Capa 1: Validación de sesión activa
  const isAuthenticated = keycloakService.isLoggedIn();
  if (!isAuthenticated) {
    const redirectUri =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin + state.url
        : state.url;

    await keycloakService.login({ redirectUri });
    return false;
  }

  // Capa 2: Validación de roles requeridos por la ruta
  const requiredRoles = extractRequiredRoles(route);
  if (requiredRoles.length === 0) {
    return true;
  }

  const hasAccess = requiredRoles.some((role) => keycloakService.hasRole(role));
  if (!hasAccess) {
    return router.createUrlTree(['/unauthorized']);
  }

  return true;
};

function extractRequiredRoles(route: ActivatedRouteSnapshot): string[] {
  const roles = route.data?.['roles'];
  if (Array.isArray(roles)) {
    return roles.filter((role): role is string => typeof role === 'string');
  }

  const singleRole = route.data?.['role'];
  if (typeof singleRole === 'string' && singleRole.trim().length > 0) {
    return [singleRole.trim()];
  }

  return [];
}
