import { Component, computed, HostListener, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { TriviaService } from '../../core/services/trivia.service';
import { RankingService } from '../../core/services/ranking.service';
import { GameSummaryComponent } from '../../components/game-summary/game-summary.component';
import { ResumenPartida } from '../../core/models/ranking.model';

@Component({
  selector: 'app-trivia',
  standalone: true,
  imports: [CommonModule, RouterModule, GameSummaryComponent],
  templateUrl: './trivia.component.html',
  styleUrl: './trivia.component.css',
})
export class TriviaComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  protected readonly triviaService = inject(TriviaService);
  private readonly rankingService = inject(RankingService);

  public readonly partida = this.triviaService.partida;
  public readonly preguntaActual = this.triviaService.preguntaActual;
  public readonly tiempoRestante = this.triviaService.tiempoRestante;
  public readonly puntaje = this.triviaService.puntaje;
  public readonly seleccionBloqueada = this.triviaService.seleccionBloqueada;
  public readonly opcionSeleccionada = this.triviaService.opcionSeleccionada;
  public readonly opcionCorrectaRevelada = this.triviaService.opcionCorrectaRevelada;
  public readonly ultimoResultado = this.triviaService.ultimoResultado;
  public readonly error = this.triviaService.error;
  public readonly aviso = this.triviaService.aviso;
  public readonly cargando = this.triviaService.cargando;
  public readonly mostrarResumen = this.triviaService.mostrarResumen;

  public readonly porcentajeTiempo = computed(() => {
    const restante = this.tiempoRestante();
    return Math.max(0, Math.min(100, (restante / 20) * 100));
  });

  public readonly esUltimaPregunta = computed(() => {
    const p = this.preguntaActual();
    return p ? p.numero >= p.totalPreguntas : false;
  });

  private readonly prefijos: readonly string[] = ['[A]', '[B]', '[C]', '[D]'];

  public ngOnInit(): void {
    if (!this.partida() || this.partida()?.estadoPartida !== 'EN_PROGRESO') {
      this.triviaService.iniciarPartida('CULTURA_GENERAL', 'FACIL', 5);
    }
  }

  public getPrefijo(index: number): string {
    return this.prefijos[index] ?? `[${index + 1}]`;
  }

  public responder(opcion: string): void {
    this.triviaService.responder(opcion);
  }

  public siguientePregunta(): void {
    this.triviaService.avanzarSiguientePregunta();
  }

  public reintentarConfirmacion(): void {
    this.triviaService.reintentarConfirmacion();
  }

  public reiniciarJuego(): void {
    this.triviaService.reiniciarPartida();
  }

  public volverAlLobby(): void {
    this.router.navigate(['/']);
  }

  public verRanking(): void {
    this.router.navigate(['/ranking']);
  }

  public canDeactivate(): boolean {
    this.triviaService.salirSinEsperar();
    return true;
  }

  @HostListener('window:pagehide')
  public alCerrarPagina(): void {
    this.triviaService.salirSinEsperar();
  }

  public ngOnDestroy(): void {
    this.triviaService.ngOnDestroy();
  }

  public readonly resumenPartida = computed<ResumenPartida | null>(() => {
    const p = this.partida();
    if (!p) {
      return null;
    }
    const puntajeFinal = this.puntaje();
    const aciertos = p.preguntasAcertadas ?? 0;
    const errores = p.preguntasErradas ?? 0;
    const total = p.totalPreguntas ?? 0;
    const precision = this.rankingService.calcularPrecision(aciertos, total);
    const rangoAlcanzado = this.rankingService.calcularRango(puntajeFinal);

    return {
      idPartida: p.idPartida,
      modoJuego: 'TRIVIA',
      puntajeFinal,
      aciertos,
      errores,
      totalPreguntas: total,
      tiempoSegundos: 20,
      precision,
      rangoAlcanzado,
    };
  });

  public esOpcionCorrecta(opcion: string): boolean {
    return (
      this.seleccionBloqueada() &&
      this.opcionCorrectaRevelada()?.trim().toLowerCase() === opcion.trim().toLowerCase()
    );
  }

  public esOpcionIncorrecta(opcion: string): boolean {
    return (
      this.seleccionBloqueada() &&
      this.opcionSeleccionada()?.trim().toLowerCase() === opcion.trim().toLowerCase() &&
      this.opcionCorrectaRevelada()?.trim().toLowerCase() !== opcion.trim().toLowerCase()
    );
  }
}
