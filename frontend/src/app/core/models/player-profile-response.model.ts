import { UserStats } from './user.model';

export interface PlayerProfileResponse {
  idUsuario: string;
  username?: string | null;
  email?: string;
  roles: string[];
  stats: UserStats;
  avatarSet?: 'set1' | 'set2' | 'set3' | 'set4' | null;
}
