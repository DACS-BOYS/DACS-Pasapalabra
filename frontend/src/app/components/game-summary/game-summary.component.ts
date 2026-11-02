import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResumenPartida } from '../../core/models/ranking.model';

@Component({
  selector: 'app-game-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './game-summary.component.html',
  styleUrl: './game-summary.component.css',
})
export class GameSummaryComponent {
  public readonly resumen = input<ResumenPartida | null>(null);
  public readonly titulo = input<string>('RESUMEN DE PARTIDA');
  public readonly legacyReplayTestId = input<string>('');
  public readonly legacyLobbyTestId = input<string>('');

  public readonly reiniciar = output<void>();
  public readonly irAlLobby = output<void>();
  public readonly verRanking = output<void>();

  public onReiniciar(): void {
    this.reiniciar.emit();
  }

  public onIrAlLobby(): void {
    this.irAlLobby.emit();
  }

  public onVerRanking(): void {
    this.verRanking.emit();
  }
}
