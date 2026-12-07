export type AvatarSet = 'set1' | 'set2' | 'set3' | 'set4';

export interface UserStats {
  partidasJugadas: number;
  partidasGanadas: number;
  puntajeAcumulado: number;
  posicionRankingSemanal?: number;
  posicionRankingGlobal?: number;
  historicoEstimado?: boolean;
}

export interface UserProfile {
  idUsuario: string;
  username: string | null;
  email?: string;
  avatarUrl: string;
  avatarSet: AvatarSet;
  roles: string[];
  stats: UserStats;
}

export interface AvatarOption {
  id: AvatarSet;
  label: string;
  description: string;
}
