import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  computed,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ModalidadRosco, RoscoService } from '../../core/services/rosco.service';
import { RankingService } from '../../core/services/ranking.service';
import { GameSummaryComponent } from '../../components/game-summary/game-summary.component';
import { LetraRosco } from '../../core/models/rosco.model';
import { ResumenPartida } from '../../core/models/ranking.model';

export interface LetraPosicionada {
  letra: LetraRosco;
  index: number;
  topStyle: string;
  leftStyle: string;
}

@Component({
  selector: 'app-rosco',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, GameSummaryComponent],
  templateUrl: './rosco.component.html',
  styleUrl: './rosco.component.css',
})
export class RoscoComponent implements OnInit, OnDestroy {
  protected readonly roscoService = inject(RoscoService);
  private readonly rankingService = inject(RankingService);
  private readonly router = inject(Router);

  @ViewChild('respuestaInput') public respuestaInputElement?: ElementRef<HTMLInputElement>;

  public readonly partida = this.roscoService.partida;
  public readonly tiempoRestante = this.roscoService.tiempoRestante;
  public readonly letraActual = this.roscoService.letraActual;
  public readonly casillasPalabra = this.roscoService.casillasActuales;
  public readonly modalidad = this.roscoService.modalidad;
  public readonly operacionEnCurso = this.roscoService.operacionEnCurso;
  public readonly modoRespaldo = this.roscoService.modoRespaldo;
  public readonly error = this.roscoService.error;

  public textoRespuesta: string = '';

  public readonly aciertosCount = computed(() => {
    const p = this.partida();
    return p ? p.letras.filter((l) => l.estado === 'ACERTADA').length : 0;
  });

  public readonly erroresCount = computed(() => {
    const p = this.partida();
    return p ? p.letras.filter((l) => l.estado === 'ERRADA').length : 0;
  });

  public readonly pendientesCount = computed(() => {
    const p = this.partida();
    if (!p) {
      return 0;
    }
    return p.letras.filter(
      (l) => l.estado === 'PENDIENTE' || l.estado === 'PASADA' || l.estado === 'ACTUAL'
    ).length;
  });

  /**
   * Distribución circular matemática de las 25 letras alrededor del rosco.
   * La letra A (índice 0) se ubica en la posición superior (-90° / 12 o'clock),
   * y las siguientes avanzan en sentido horario en radio 43%.
   */
  public readonly letrasPosicionadas = computed<LetraPosicionada[]>(() => {
    const p = this.partida();
    if (!p) {
      return [];
    }

    const total = p.letras.length;
    const radioPct = 43;

    return p.letras.map((letra, index) => {
      const anguloDeg = index * (360 / total) - 90;
      const rad = (anguloDeg * Math.PI) / 180;
      const left = 50 + radioPct * Math.cos(rad);
      const top = 50 + radioPct * Math.sin(rad);

      return {
        letra,
        index,
        topStyle: `${top.toFixed(2)}%`,
        leftStyle: `${left.toFixed(2)}%`,
      };
    });
  });

  public ngOnInit(): void {
    const p = this.partida();
    if (!p || p.estadoPartida !== 'EN_PROGRESO') {
      this.roscoService.iniciarPartida(120);
    }
    this.enfocarInput();
  }

  public ngOnDestroy(): void {
    this.roscoService.detenerTemporizador();
  }

  public enfocarInput(): void {
    setTimeout(() => {
      this.respuestaInputElement?.nativeElement?.focus();
    }, 0);
  }

  public enviarRespuesta(): void {
    if (this.partida()?.estadoPartida !== 'EN_PROGRESO') {
      return;
    }
    this.roscoService.enviarRespuesta(this.textoRespuesta);
    this.textoRespuesta = '';
    this.enfocarInput();
  }

  public pasarPalabra(): void {
    if (this.partida()?.estadoPartida !== 'EN_PROGRESO') {
      return;
    }
    this.roscoService.pasarPalabra();
    this.textoRespuesta = '';
    this.enfocarInput();
  }

  public pedirPista(): void {
    if (this.partida()?.estadoPartida !== 'EN_PROGRESO') {
      return;
    }
    this.roscoService.pedirPista();
    this.enfocarInput();
  }

  public seleccionarModalidad(modalidad: ModalidadRosco): void {
    this.textoRespuesta = '';
    this.roscoService.seleccionarModalidad(modalidad);
  }

  public responderAcierto(): void {
    this.roscoService.responder(true);
    this.textoRespuesta = '';
    this.enfocarInput();
  }

  public responderError(): void {
    this.roscoService.responder(false);
    this.textoRespuesta = '';
    this.enfocarInput();
  }

  public reiniciarJuego(): void {
    this.roscoService.reiniciarPartida();
    this.textoRespuesta = '';
    this.enfocarInput();
  }

  public volverAlLobby(): void {
    this.roscoService.finalizarPartida();
    this.router.navigate(['/']);
  }

  public verRanking(): void {
    this.roscoService.finalizarPartida();
    this.router.navigate(['/ranking']);
  }

  public readonly resumenPartida = computed<ResumenPartida | null>(() => {
    const p = this.partida();
    if (!p) {
      return null;
    }
    const puntajeFinal = p.puntaje ?? 0;
    const aciertos = p.letras.filter((l) => l.estado === 'ACERTADA').length;
    const errores = p.letras.filter((l) => l.estado === 'ERRADA').length;
    const total = p.letras.length || 25;
    const tiempoSegundos = Math.max(0, 120 - (this.tiempoRestante() ?? 0));
    const precision = this.rankingService.calcularPrecision(aciertos, total);
    const rangoAlcanzado = this.rankingService.calcularRango(puntajeFinal);

    return {
      idPartida: p.idPartida,
      modoJuego: 'ROSCO',
      puntajeFinal,
      aciertos,
      errores,
      totalPreguntas: total,
      tiempoSegundos,
      precision,
      rangoAlcanzado,
    };
  });
}
