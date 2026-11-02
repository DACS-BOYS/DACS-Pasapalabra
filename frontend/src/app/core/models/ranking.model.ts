export type PeriodoRanking = 'SEMANAL' | 'GLOBAL';
export type ModoJuegoRanking = 'TODOS' | 'ROSCO' | 'TRIVIA';
export type RangoArcade = 'NOVATO' | 'VETERANO' | 'MAESTRO' | 'LEGENDARIO';

export interface RankingEntry {
  posicion: number;
  idUsuario: string;
  username: string;
  avatarUrl: string;
  avatarSet: string;
  modoJuego: ModoJuegoRanking;
  puntaje: number;
  aciertos: number;
  totalPreguntas: number;
  fechaRegistro: string;
}

export interface RankingLeaderboard {
  periodo: PeriodoRanking;
  modoJuego: ModoJuegoRanking;
  totalJugadores: number;
  topJugadores: RankingEntry[];
  posicionUsuarioActual?: RankingEntry | null;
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
