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
  public readonly avatarError = signal<string | null>(null);
  public readonly avatarSaving = signal(false);

  private readonly avatarOptions: AvatarOption[] = [
    { id: 'set1', label: 'Robots', description: 'Autómatas retro clásicos' },
    { id: 'set2', label: 'Monstruos', description: 'Criaturas fantásticas pixel-friendly' },
    { id: 'set3', label: 'Aliens', description: 'Cabezas flotantes / Aliens' },
    { id: 'set4', label: 'Gatitos', description: 'Felinos espaciales' },
  ];

  /**
   * Construye la URL de avatar procedural con RoboHash.
   */
  public buildAvatarUrl(username: string | null, set: AvatarSet): string {
    return username ? `https://robohash.dark-gaming.com/${encodeURIComponent(username)}?set=${set}` : '';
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
  public async changeAvatarSet(set: AvatarSet): Promise<void> {
    if (this.avatarSaving()) return;
    const user = this.currentUser();
    if (!user) return;
    this.avatarError.set(null);
    this.avatarSaving.set(true);
    try {
      await firstValueFrom(this.http.put('/api/player/avatar', { avatarSet: set }));
      if (this.currentUser()?.idUsuario !== user.idUsuario) return;
      this.currentAvatarSet.set(set);
      const updatedUser: UserProfile = {
        ...user,
        avatarSet: set,
        avatarUrl: this.buildAvatarUrl(user.username, set),
      };
      this.currentUser.set(updatedUser);
    } catch {
      this.avatarError.set('No se pudo guardar el avatar. Intentá nuevamente.');
    } finally {
      this.avatarSaving.set(false);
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
    try {
      const response = await firstValueFrom(
        this.http.get<PlayerProfileResponse>('/api/player/profile')
      );
      const activeSet = response.avatarSet ?? 'set1';
      this.currentAvatarSet.set(activeSet);
      const user: UserProfile = {
        ...response,
        username: response.username ?? null,
        avatarSet: activeSet,
        avatarUrl: this.buildAvatarUrl(response.username ?? null, activeSet),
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
