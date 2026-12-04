import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { KeycloakService } from './keycloak.service';
import { AvatarOption, AvatarSet, UserProfile } from '../models/user.model';
import { PlayerProfileResponse } from '../models/player-profile-response.model';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly keycloakService = inject(KeycloakService);
  private readonly http = inject(HttpClient);

  public readonly currentUser = signal<UserProfile | null>(null);
  public readonly currentAvatarSet = signal<AvatarSet>('set1');
  public readonly profileLoadState = signal<'idle' | 'loading' | 'loaded' | 'error'>('idle');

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

  /** Loads the authenticated player's persisted profile through the BFF. */
  public async loadUserProfile(): Promise<UserProfile | null> {
    if (!this.keycloakService.isLoggedIn()) {
      this.currentUser.set(null);
      this.profileLoadState.set('idle');
      return null;
    }

    this.currentUser.set(null);
    this.profileLoadState.set('loading');
    const activeSet = this.currentAvatarSet();
    try {
      const response = await firstValueFrom(
        this.http.get<PlayerProfileResponse>('/api/player/profile')
      );
      const user: UserProfile = {
        ...response,
        avatarSet: activeSet,
        avatarUrl: this.buildAvatarUrl(response.username, activeSet),
      };
      this.currentUser.set(user);
      this.profileLoadState.set('loaded');
      return user;
    } catch (error) {
      this.profileLoadState.set('error');
      throw error;
    }
  }
}
