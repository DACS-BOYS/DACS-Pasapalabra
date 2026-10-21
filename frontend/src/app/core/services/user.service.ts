import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { KeycloakService } from './keycloak.service';
import { AvatarOption, AvatarSet, UserProfile } from '../models/user.model';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly keycloakService = inject(KeycloakService);
  private readonly http = inject(HttpClient);

  public readonly currentUser = signal<UserProfile | null>(null);
  public readonly currentAvatarSet = signal<AvatarSet>('set1');

  private readonly avatarOptions: AvatarOption[] = [
    { id: 'set1', label: 'Robots', description: 'Autómatas retro clásicos' },
    { id: 'set2', label: 'Monstruos', description: 'Criaturas fantásticas pixel-friendly' },
    { id: 'set3', label: 'Aliens', description: 'Cabezas flotantes / Aliens' },
    { id: 'set4', label: 'Gatitos', description: 'Felinos espaciales' },
  ];

  /**
   * Construye la URL de avatar procedural con RoboHash.
   */
  public buildAvatarUrl(username: string, set: AvatarSet): string {
    const safeUsername = username ? encodeURIComponent(username) : 'jugador';
    return `https://robohash.dark-gaming.com/${safeUsername}?set=${set}`;
  }

  /**
   * Retorna las 4 opciones de sets de avatares disponibles.
   */
  public getAvatarOptions(): AvatarOption[] {
    return [...this.avatarOptions];
  }

  /**
   * Cambia el set de avatar del usuario y actualiza reactivamente el signal.
   */
  public changeAvatarSet(set: AvatarSet): void {
    this.currentAvatarSet.set(set);
    const user = this.currentUser();
    if (user) {
      const updatedUser: UserProfile = {
        ...user,
        avatarSet: set,
        avatarUrl: this.buildAvatarUrl(user.username, set),
      };
      this.currentUser.set(updatedUser);
    }
  }

  /**
   * Carga el perfil del usuario autenticado vía Keycloak o fallback resiliente.
   */
  public async loadUserProfile(): Promise<UserProfile | null> {
    if (!this.keycloakService.isLoggedIn()) {
      this.currentUser.set(null);
      return null;
    }

    const keycloakProfile = await this.keycloakService.getUserProfile();
    const username =
      keycloakProfile?.username || this.keycloakService.getUsername() || 'jugador1';
    const email = keycloakProfile?.email || undefined;
    const idUsuario = keycloakProfile?.id || `usr-${username}`;
    const roles = this.keycloakService.getUserRoles();
    const activeSet = this.currentAvatarSet();

    const fallbackProfile: UserProfile = {
      idUsuario,
      username,
      email,
      avatarUrl: this.buildAvatarUrl(username, activeSet),
      avatarSet: activeSet,
      roles: roles.length > 0 ? roles : ['ROLE_USER'],
      stats: {
        partidasJugadas: 14,
        partidasGanadas: 9,
        puntajeAcumulado: 1540,
        posicionRankingSemanal: 3,
        posicionRankingGlobal: 12,
      },
    };

    try {
      const remoteProfile = await firstValueFrom(
        this.http.get<UserProfile>('/api/player/profile')
      );
      if (remoteProfile) {
        const mergedProfile: UserProfile = {
          ...remoteProfile,
          avatarSet: activeSet,
          avatarUrl: this.buildAvatarUrl(remoteProfile.username || username, activeSet),
        };
        this.currentUser.set(mergedProfile);
        return mergedProfile;
      }
    } catch {
      // Endpoint aún en desarrollo o no disponible: fallback resiliente a mock realista
    }

    this.currentUser.set(fallbackProfile);
    return fallbackProfile;
  }
}
