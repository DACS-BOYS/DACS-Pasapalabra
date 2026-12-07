import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./screens/lobby/lobby.component').then((m) => m.LobbyComponent),
  },
  {
    path: 'unauthorized',
    loadComponent: () =>
      import('./screens/unauthorized/unauthorized.component').then(
        (m) => m.UnauthorizedComponent
      ),
  },
  {
    path: 'rosco',
    loadComponent: () =>
      import('./screens/rosco/rosco.component').then((m) => m.RoscoComponent),
    canDeactivate: [(component) => component.canDeactivate()],
  },
  {
    path: 'trivia',
    loadComponent: () =>
      import('./screens/trivia/trivia.component').then((m) => m.TriviaComponent),
    canDeactivate: [(component) => component.canDeactivate()],
  },
  {
    path: 'ranking',
    loadComponent: () =>
      import('./screens/leaderboard/leaderboard.component').then(
        (m) => m.LeaderboardComponent
      ),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./screens/unauthorized/unauthorized.component').then(
        (m) => m.UnauthorizedComponent
      ),
    canActivate: [roleGuard],
    data: { roles: ['ROLE_ADMIN'] },
  },
  {
    path: '**',
    redirectTo: '',
  },
];
