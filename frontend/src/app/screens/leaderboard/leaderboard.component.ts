import { Component, OnInit, inject, computed, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { RankingService } from '../../core/services/ranking.service';
import {
  ModoJuegoRanking,
  PeriodoRanking,
  RankingEntry,
} from '../../core/models/ranking.model';
import { applyAvatarFallback, getAvatarInitials } from '../../core/utils/avatar-fallback';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule, DatePipe],
  templateUrl: './leaderboard.component.html',
  styleUrl: './leaderboard.component.css',
})
export class LeaderboardComponent implements OnInit {
  protected readonly rankingService = inject(RankingService);
  private readonly router = inject(Router);

  public readonly activePeriodo = this.rankingService.activePeriodo;
  public readonly activeModo = this.rankingService.activeModo;
  public readonly leaderboard = this.rankingService.leaderboard;
  public readonly cargando = this.rankingService.cargando;
  public readonly error = this.rankingService.error;
  private readonly loadedAvatars = signal<Record<string, boolean>>({});

  public readonly top3 = computed<RankingEntry[]>(() => {
    return this.leaderboard()?.topJugadores.slice(0, 3) ?? [];
  });

  public readonly primerPuesto = computed<RankingEntry | null>(() => {
    return this.top3()[0] ?? null;
  });

  public readonly segundoPuesto = computed<RankingEntry | null>(() => {
    return this.top3()[1] ?? null;
  });

  public readonly tercerPuesto = computed<RankingEntry | null>(() => {
    return this.top3()[2] ?? null;
  });

  public readonly rosterTop10 = computed<RankingEntry[]>(() => {
    return this.leaderboard()?.topJugadores ?? [];
  });

  public readonly posicionUsuarioActual = computed<RankingEntry | null>(() => {
    return this.leaderboard()?.posicionUsuarioActual ?? null;
  });

  public ngOnInit(): void {
    this.rankingService.loadLeaderboard();
  }

  public setPeriodo(periodo: PeriodoRanking): void {
    if (this.activePeriodo() !== periodo) {
      this.rankingService.loadLeaderboard(periodo, this.activeModo());
    }
  }

  public setModo(modo: ModoJuegoRanking): void {
    if (this.activeModo() !== modo) {
      this.rankingService.loadLeaderboard(this.activePeriodo(), modo);
    }
  }

  public jugarRosco(): void {
    this.router.navigate(['/rosco']);
  }

  public jugarTrivia(): void {
    this.router.navigate(['/trivia']);
  }

  public volverAlLobby(): void {
    this.router.navigate(['/']);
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
    return username ? getAvatarInitials(username) : '?';
  }

  public onAvatarError(event: Event, username: string | undefined | null): void {
    applyAvatarFallback(event, username);
  }
}
