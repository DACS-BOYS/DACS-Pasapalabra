import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { KeycloakService } from '../../core/services/keycloak.service';
import { UserService } from '../../core/services/user.service';
import { AvatarOption, AvatarSet } from '../../core/models/user.model';
import { applyAvatarFallback, getAvatarInitials } from '../../core/utils/avatar-fallback';
import { HttpErrorResponse } from '@angular/common/http';
import { GameBankService } from '../../core/services/game-bank.service';
import { LETRAS_ROSCO } from '../../core/models/rosco.model';
import { BANCO_PALABRAS_ROSCO, EntradaBancoRosco } from '../../core/services/rosco.bank';
import { BANCO_PREGUNTAS_TRIVIA, BancoItemTrivia } from '../../core/services/trivia.service';

export interface HighScoreEntry {
  posicion: number;
  username: string;
  avatarUrl: string;
  puntaje: number;
}

@Component({
  selector: 'app-lobby',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './lobby.component.html',
  styleUrl: './lobby.component.css',
})
export class LobbyComponent implements OnInit {
  private readonly keycloakService = inject(KeycloakService);
  protected readonly gameBankService = inject(GameBankService);
  protected readonly userService = inject(UserService);

  public readonly user = this.userService.currentUser;
  public readonly currentAvatarSet = this.userService.currentAvatarSet;
  public readonly avatarOptions: AvatarOption[] = this.userService.getAvatarOptions();
  public readonly isProfileLoading = signal(false);
  public readonly profileLoadError = signal<string | null>(null);
  private readonly loadedAvatars = signal<Record<string, boolean>>({});
  public readonly previewExpanded = signal(false);

  public readonly roscoPreview = computed<Array<{ letra: string } & EntradaBancoRosco>>(() =>
    LETRAS_ROSCO.map((letra) => ({
      letra,
      ...(this.gameBankService.roscoBank()[letra] ?? BANCO_PALABRAS_ROSCO[letra]),
    })),
  );

  public readonly triviaPreview = computed<readonly BancoItemTrivia[]>(() => {
    const generated = this.gameBankService.triviaBank();
    return (generated.length > 0 ? generated : BANCO_PREGUNTAS_TRIVIA).slice();
  });

  public togglePreview(): void {
    this.previewExpanded.update((expanded) => !expanded);
  }

  public isLoggedIn(): boolean {
    return !!this.user() || this.keycloakService.isLoggedIn();
  }

  public readonly winRate = computed(() => {
    const stats = this.user()?.stats;
    if (!stats || stats.partidasJugadas === 0) {
      return '0%';
    }
    const rate = Math.round((stats.partidasGanadas / stats.partidasJugadas) * 100);
    return `${rate}%`;
  });

  public readonly highScores: HighScoreEntry[] = [
    {
      posicion: 1,
      username: 'CyberChampion',
      avatarUrl: 'https://robohash.dark-gaming.com/CyberChampion?set=set1',
      puntaje: 2450,
    },
    {
      posicion: 2,
      username: 'PixelMaster',
      avatarUrl: 'https://robohash.dark-gaming.com/PixelMaster?set=set2',
      puntaje: 1980,
    },
    {
      posicion: 3,
      username: 'RetroQueen',
      avatarUrl: 'https://robohash.dark-gaming.com/RetroQueen?set=set4',
      puntaje: 1620,
    },
  ];

  public async ngOnInit(): Promise<void> {
    this.isProfileLoading.set(true);
    this.profileLoadError.set(null);
    void this.gameBankService.loadCurrent();
    try {
      await this.userService.loadUserProfile();
    } catch (error) {
      this.profileLoadError.set(
        error instanceof HttpErrorResponse && error.status === 404
          ? 'Tu perfil estadístico todavía no está registrado. Contacta al equipo para solicitar su habilitación.'
          : 'No se pudo cargar tu perfil. Intenta nuevamente más tarde.'
      );
    } finally {
      this.isProfileLoading.set(false);
    }
  }

  public selectAvatarSet(set: AvatarSet): void {
    this.userService.changeAvatarSet(set);
  }

  public login(): void {
    this.keycloakService.login();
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
