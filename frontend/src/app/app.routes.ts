import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'unauthorized',
    loadComponent: () =>
      import('./screens/unauthorized/unauthorized.component').then(
        (m) => m.UnauthorizedComponent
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
];
