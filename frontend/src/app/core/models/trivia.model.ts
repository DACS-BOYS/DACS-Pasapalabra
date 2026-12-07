export type DificultadTrivia = 'FACIL' | 'MEDIA' | 'DIFICIL';

export type CategoriaTrivia =
  | 'CIENCIA'
  | 'HISTORIA'
  | 'ENTRETENIMIENTO'
  | 'GEOGRAFIA'
  | 'CULTURA_GENERAL';

export type EstadoTrivia = 'EN_PROGRESO' | 'COMPLETADA' | 'TIEMPO_AGOTADO' | 'ABANDONADA';

export interface IniciarTriviaRequest {
  categoria: CategoriaTrivia;
  dificultad: DificultadTrivia;
  cantidadPreguntas: number;
}

export interface PreguntaTrivia {
  idPregunta: string;
  numero: number;
  totalPreguntas: number;
  categoria: CategoriaTrivia | string;
  dificultad: DificultadTrivia;
  enunciado: string;
  opciones: string[];
  tiempoLimite: number;
  opcionCorrecta?: string | null;
}

export interface PartidaTrivia {
  idPartida: string;
  categoria: CategoriaTrivia;
  dificultad: DificultadTrivia;
  puntaje: number;
  preguntaActual: PreguntaTrivia | null;
  estadoPartida: EstadoTrivia;
  totalPreguntas: number;
  preguntasAcertadas: number;
  preguntasErradas: number;
  preguntas?: PreguntaTrivia[];
}

export interface ResponderTriviaRequest {
  idPartida: string;
  idPregunta: string;
  opcionSeleccionada: string;
  tiempoRestante: number;
}

export interface ResultadoTriviaResponse {
  esCorrecta: boolean;
  opcionCorrecta: string;
  puntosBase: number;
  bonificacionTiempo: number;
  puntosTotalesPregunta: number;
  nuevoPuntajeAcumulado: number;
  siguientePregunta: PreguntaTrivia | null;
  partidaFinalizada: boolean;
}
