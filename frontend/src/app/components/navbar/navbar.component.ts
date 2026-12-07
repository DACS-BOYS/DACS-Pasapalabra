import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { KeycloakService } from '../../core/services/keycloak.service';
import { UserService } from '../../core/services/user.service';
import { applyAvatarFallback, getAvatarInitials } from '../../core/utils/avatar-fallback';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent {
  private readonly keycloakService = inject(KeycloakService);
  private readonly router = inject(Router);
  protected readonly userService = inject(UserService);

  public readonly user = this.userService.currentUser;
  private readonly loadedAvatars = signal<Record<string, boolean>>({});

  public readonly isLoggedIn = computed(() => {
    this.userService.profileLoadState();
    return !!this.user() || this.keycloakService.isLoggedIn();
  });

  public readonly isAdmin = computed(() => {
    const u = this.user();
    if (u && u.roles && u.roles.includes('ROLE_ADMIN')) {
      return true;
    }
    return this.keycloakService.hasRole('ROLE_ADMIN');
  });

  public readonly userRoleLabel = computed(() => {
    return this.isAdmin() ? 'ADMIN' : 'JUGADOR';
  });

  public login(): void {
    this.keycloakService.login();
  }

  public async logout(): Promise<void> {
    if ((this.router.url.startsWith('/rosco') || this.router.url.startsWith('/trivia'))
        && !await this.router.navigate(['/'])) return;
    const redirectUri =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}/`
        : undefined;
    this.keycloakService.logout(redirectUri);
  }

  public onAvatarLoad(url: string | undefined | null): void {
    if (!url) {
      return;
    }
    this.loadedAvatars.update((curr) => ({ ...curr, [url]: true }));
  }

  public isAvatarLoaded(url: string | undefined | null): boolean {
    return !!url && !!this.loadedAvatars()[url];
  }

  public getInitials(username: string | undefined | null): string {
    return getAvatarInitials(username);
  }

  public onAvatarError(event: Event, username: string | undefined | null): void {
    applyAvatarFallback(event, username);
  }
}
