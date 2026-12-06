import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { EntradaBancoRosco } from './rosco.bank';
import type { BancoItemTrivia } from './trivia.service';

export type BankSource = 'API' | 'LOCAL' | 'MIXTA';

export interface GameBankResponse {
  roscoSource: BankSource;
  triviaSource: BankSource;
  rosco: Array<{
    letra: string;
    palabra: string;
    definicion: string;
  }>;
  trivia: Array<{
    idPregunta: string;
    categoria: BancoItemTrivia['categoria'];
    dificultad: BancoItemTrivia['dificultad'];
    enunciado: string;
    opcionCorrecta: string;
    distractores: string[];
  }>;
  roscoChanged: number;
  triviaChanged: number;
  warning: string | null;
}

@Injectable({ providedIn: 'root' })
export class GameBankService {
  private readonly http = inject(HttpClient);

  public readonly roscoSource = signal<BankSource>('LOCAL');
  public readonly triviaSource = signal<BankSource>('LOCAL');
  public readonly roscoBank = signal<Readonly<Record<string, EntradaBancoRosco>>>({});
  public readonly triviaBank = signal<readonly BancoItemTrivia[]>([]);
  public readonly isGenerating = signal(false);
  public readonly generationError = signal<string | null>(null);
  public readonly generationSuccess = signal<string | null>(null);
  public readonly roscoCount = signal(0);
  public readonly triviaCount = signal(0);
  public readonly lastGeneratedAt = signal<Date | null>(null);
  public readonly roscoChanged = signal(0);
  public readonly triviaChanged = signal(0);
  public readonly bankWarning = signal<string | null>(null);

  public async loadCurrent(): Promise<void> {
    try {
      const response = await firstValueFrom(
        this.http.get<GameBankResponse>(`${environment.apiUrl}/game/banks`)
      );
      this.applyResponse(response);
    } catch {
      // Keep the local fallback without blocking the lobby.
    }
  }

  public async regenerate(): Promise<void> {
    this.isGenerating.set(true);
    this.generationError.set(null);
    this.generationSuccess.set(null);

    try {
      const response = await firstValueFrom(
        this.http.post<GameBankResponse>(`${environment.apiUrl}/game/banks/regenerate`, {})
      );

      this.applyResponse(response);
    } catch (error) {
      this.roscoBank.set({});
      this.triviaBank.set([]);
      this.roscoSource.set('LOCAL');
      this.triviaSource.set('LOCAL');
      this.roscoCount.set(0);
      this.triviaCount.set(0);
      this.generationError.set(
        error instanceof Error
          ? `No se pudo regenerar desde las APIs externas: ${error.message}`
          : 'No se pudo regenerar desde las APIs externas. Se conservarán los bancos locales.'
      );
    } finally {
      this.isGenerating.set(false);
    }
  }

  private applyResponse(response: GameBankResponse): void {
    const rosco: Record<string, EntradaBancoRosco> = {};
      for (const entry of response.rosco) {
        const letra = entry.letra.toUpperCase();
        if (!letra || !entry.palabra?.trim()) continue;
        rosco[letra] = {
          palabra: entry.palabra.trim().toUpperCase(),
          definicion: entry.definicion?.trim() || `Palabra obtenida externamente: ${entry.palabra}`,
          prefijo: 'EMPIEZA_CON',
        };
      }
      this.roscoBank.set(rosco);
      this.roscoSource.set(response.roscoSource);
      this.roscoCount.set(Object.keys(rosco).length);

      const trivia = response.trivia
        .filter((entry) => entry.distractores.length >= 3)
        .map((entry) => ({
          idPregunta: entry.idPregunta,
          categoria: entry.categoria,
          dificultad: entry.dificultad,
          enunciado: entry.enunciado,
          opcionCorrecta: entry.opcionCorrecta,
          distractores: [entry.distractores[0], entry.distractores[1], entry.distractores[2]] as [string, string, string],
        }));
      this.triviaBank.set(trivia);
      this.triviaSource.set(trivia.length >= 5 ? response.triviaSource : 'LOCAL');
      this.triviaCount.set(trivia.length);
      this.lastGeneratedAt.set(new Date());
      this.roscoChanged.set(response.roscoChanged ?? 0);
      this.triviaChanged.set(response.triviaChanged ?? 0);
      this.bankWarning.set(response.warning ?? null);
      if (Object.keys(rosco).length === 0 && trivia.length === 0) {
        this.generationError.set(
          'Las APIs externas no devolvieron datos (la API de palabras puede estar limitada por solicitudes). Se conservarán los bancos locales.'
        );
        this.generationSuccess.set(null);
      } else {
        this.generationSuccess.set(
          `Bancos actualizados: ${Object.keys(rosco).length} palabras de Rosco y ${trivia.length} preguntas de Trivia.`
        );
      }
  }
}
