import { Injectable, inject } from '@angular/core';
import { KeycloakService as KeycloakAngular } from 'keycloak-angular';
import { KeycloakLoginOptions, KeycloakProfile } from 'keycloak-js';
import { keycloakConfig, keycloakInitOptions } from '../config/keycloak.config';

@Injectable({
  providedIn: 'root',
})
export class KeycloakService {
  private readonly keycloak = inject(KeycloakAngular);

  /**
   * Inicializa la instancia del cliente Keycloak con PKCE S256 y carga inicial de perfil.
   */
  public async init(): Promise<boolean> {
    try {
      return await this.keycloak.init({
        config: keycloakConfig,
        initOptions: keycloakInitOptions,
        enableBearerInterceptor: false,
        loadUserProfileAtStartUp: false,
      });
    } catch (error) {
      console.error('Error al inicializar Keycloak:', error);
      return false;
    }
  }

  /**
   * Indica si el usuario actual cuenta con una sesión autenticada activa.
   */
  public isLoggedIn(): boolean {
    return this.keycloak.isLoggedIn();
  }

  /**
   * Obtiene el perfil del usuario autenticado (nombre, email, username).
   */
  public async getUserProfile(): Promise<KeycloakProfile | null> {
    if (!this.isLoggedIn()) {
      return null;
    }
    try {
      return await this.keycloak.loadUserProfile();
    } catch {
      return null;
    }
  }

  /**
   * Retorna los roles del usuario autenticado (realm y/o resource).
   */
  public getUserRoles(realmRoles: boolean = true): string[] {
    try {
      return this.keycloak.getUserRoles(realmRoles);
    } catch {
      return [];
    }
  }

  /**
   * Comprueba si el usuario autenticado posee un rol determinado.
   */
  public hasRole(role: string, resource?: string): boolean {
    try {
      return this.keycloak.isUserInRole(role, resource);
    } catch {
      return false;
    }
  }

  /**
   * Redirige al formulario de inicio de sesión de Keycloak SSO.
   */
  public login(options?: KeycloakLoginOptions): Promise<void> {
    return this.keycloak.login(options);
  }

  /**
   * Cierra la sesión activa en Keycloak y limpia credenciales locales.
   */
  public logout(redirectUri?: string): Promise<void> {
    return this.keycloak.logout(redirectUri);
  }

  /**
   * Retorna el token JWT Bearer actual del usuario autenticado.
   */
  public getToken(): Promise<string> {
    return this.keycloak.getToken();
  }

  /**
   * Retorna el nombre de usuario autenticado.
   */
  public getUsername(): string {
    try {
      return this.keycloak.getUsername();
    } catch {
      const tokenParsed = this.keycloak.getKeycloakInstance()?.tokenParsed as
        | Record<string, unknown>
        | undefined;
      return (tokenParsed?.['preferred_username'] as string) || '';
    }
  }

  public getSubject(): string {
    try {
      return (this.keycloak.getKeycloakInstance()?.tokenParsed?.['sub'] as string) || '';
    } catch {
      return '';
    }
  }

  /**
   * Comprueba si el token JWT actual se encuentra expirado.
   */
  public isTokenExpired(minValidity: number = 0): boolean {
    try {
      return this.keycloak.isTokenExpired(minValidity);
    } catch {
      return true;
    }
  }

  /**
   * Actualiza el token si su vigencia es inferior a minValidity segundos.
   */
  public updateToken(minValidity: number = 20): Promise<boolean> {
    return this.keycloak.updateToken(minValidity);
  }

  /**
   * Limpia el token y estado de autenticación local.
   */
  public clearToken(): void {
    this.keycloak.clearToken();
  }

  /**
   * Permite acceso a la instancia nativa subyacente de keycloak-js.
   */
  public getKeycloakInstance() {
    return this.keycloak.getKeycloakInstance();
  }
}
