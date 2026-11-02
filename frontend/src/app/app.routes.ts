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
  },
  {
    path: 'trivia',
    loadComponent: () =>
      import('./screens/trivia/trivia.component').then((m) => m.TriviaComponent),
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
