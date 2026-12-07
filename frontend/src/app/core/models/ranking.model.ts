export type PeriodoRanking = 'SEMANAL' | 'GLOBAL';
export type ModoJuegoRanking = 'TODOS' | 'ROSCO' | 'TRIVIA';
export type RangoArcade = 'NOVATO' | 'VETERANO' | 'MAESTRO' | 'LEGENDARIO';

export interface RankingEntry {
  posicion: number;
  idUsuario: string;
  username: string | null;
  avatarUrl: string | null;
  avatarSet: string | null;
  modoJuego: ModoJuegoRanking;
  puntaje: number;
  aciertos: number;
  totalPreguntas: number;
  fechaRegistro: string | null;
  historicoEstimado?: boolean;
}

export interface RankingLeaderboard {
  periodo: PeriodoRanking;
  modoJuego: ModoJuegoRanking;
  totalJugadores: number;
  topJugadores: RankingEntry[];
  posicionUsuarioActual?: RankingEntry | null;
  historicoEstimado?: boolean;
}

export interface ResumenPartida {
  idPartida: string;
  modoJuego: 'ROSCO' | 'TRIVIA';
  puntajeFinal: number;
  aciertos: number;
  errores: number;
  totalPreguntas: number;
  tiempoSegundos: number;
  precision: number;
  rangoAlcanzado: RangoArcade;
}
