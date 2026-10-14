import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { KeycloakService } from '../../core/services/keycloak.service';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  template: `
    <div class="unauthorized-container">
      <div class="unauthorized-card">
        <h1>403 - Acceso No Autorizado</h1>
        <p>No posees los permisos o roles necesarios para acceder a este recurso.</p>
        <div class="actions">
          <button type="button" class="btn btn-primary" (click)="goHome()">Volver al Inicio</button>
          <button type="button" class="btn btn-secondary" (click)="logout()">Cerrar Sesión</button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .unauthorized-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 80vh;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .unauthorized-card {
      text-align: center;
      padding: 2.5rem;
      border-radius: 12px;
      background: #ffffff;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
      max-width: 480px;
    }
    h1 {
      color: #dc3545;
      margin-bottom: 1rem;
      font-size: 1.8rem;
    }
    p {
      color: #6c757d;
      margin-bottom: 2rem;
      line-height: 1.5;
    }
    .actions {
      display: flex;
      gap: 1rem;
      justify-content: center;
    }
    .btn {
      padding: 0.6rem 1.2rem;
      border-radius: 6px;
      font-weight: 500;
      cursor: pointer;
      border: none;
      transition: background-color 0.2s;
    }
    .btn-primary {
      background-color: #0d6efd;
      color: #fff;
    }
    .btn-primary:hover {
      background-color: #0b5ed7;
    }
    .btn-secondary {
      background-color: #6c757d;
      color: #fff;
    }
    .btn-secondary:hover {
      background-color: #5c636a;
    }
  `,
})
export class UnauthorizedComponent {
  private readonly router = inject(Router);
  private readonly keycloakService = inject(KeycloakService);

  public goHome(): void {
    this.router.navigate(['/']);
  }

  public logout(): void {
    this.keycloakService.logout();
  }
}
