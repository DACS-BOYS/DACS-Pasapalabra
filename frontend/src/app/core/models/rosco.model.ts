export type EstadoLetra = 'PENDIENTE' | 'ACTUAL' | 'ACERTADA' | 'ERRADA' | 'PASADA';

export type PrefijoLetra = 'EMPIEZA_CON' | 'CONTIENE';

export type EstadoPartida = 'EN_PROGRESO' | 'COMPLETADA' | 'TIEMPO_AGOTADO' | 'FINALIZADA';

export interface LetraRosco {
  letra: string;
  estado: EstadoLetra;
  definicion: string;
  longitud: number;
  prefijo: PrefijoLetra;
  letrasPista?: (string | null)[];
  pistaUsada?: boolean;
  puntosPotenciales?: number;
}

export interface PartidaRosco {
  idPartida: string;
  puntaje: number;
  tiempoRestante: number;
  letras: LetraRosco[];
  indiceActual: number;
  estadoPartida: EstadoPartida;
}

export interface ValidarRespuestaRequest {
  idPartida: string;
  letra: string;
  respuesta: string;
  conPista: boolean;
}

export interface ResultadoValidacionResponse {
  esCorrecta: boolean;
  palabraSolucion: string | null;
  puntosOtorgados: number;
  nuevoPuntaje: number;
  nuevoEstado: 'ACERTADA' | 'ERRADA';
  partidaFinalizada: boolean;
  tiempoRestante: number;
}

export interface SolicitarPistaRequest {
  idPartida: string;
  letra: string;
}

export interface PistaReveladaResponse {
  letraPista: string;
  posicion: number;
  letrasReveladas: (string | null)[];
  puntajePotencial: number;
}

/**
 * Alfabeto canónico del Rosco de Pasapalabra en español (24 letras: excluye K y W).
 */
export const LETRAS_ROSCO: readonly string[] = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T',
  'U', 'V', 'X', 'Y', 'Z'
] as const;

