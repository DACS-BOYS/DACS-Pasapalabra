import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { GameBankService } from '../../core/services/game-bank.service';
import { LETRAS_ROSCO } from '../../core/models/rosco.model';
import { BANCO_PALABRAS_ROSCO, EntradaBancoRosco } from '../../core/services/rosco.bank';
import { BANCO_PREGUNTAS_TRIVIA, BancoItemTrivia } from '../../core/services/trivia.service';

export interface AdminStatusResponse {
  status: string;
  message: string;
  timestamp: string;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly gameBankService = inject(GameBankService);

  public readonly adminStatus = signal<AdminStatusResponse | null>(null);
  public readonly statusLoading = signal(false);
  public readonly statusError = signal<string | null>(null);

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

  public async ngOnInit(): Promise<void> {
    void this.gameBankService.loadCurrent();
    await this.loadAdminStatus();
  }

  public async loadAdminStatus(): Promise<void> {
    this.statusLoading.set(true);
    this.statusError.set(null);

    try {
      const response = await firstValueFrom(
        this.http.get<AdminStatusResponse>(`${environment.apiUrl}/admin/status`)
      );
      this.adminStatus.set(response);
    } catch {
      this.adminStatus.set(null);
      this.statusError.set('No se pudo verificar el estado del panel de administración.');
    } finally {
      this.statusLoading.set(false);
    }
  }
}
