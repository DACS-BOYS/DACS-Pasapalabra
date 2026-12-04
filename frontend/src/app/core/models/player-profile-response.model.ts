import { UserStats } from './user.model';

export interface PlayerProfileResponse {
  idUsuario: string;
  username: string;
  email?: string;
  roles: string[];
  stats: UserStats;
}
