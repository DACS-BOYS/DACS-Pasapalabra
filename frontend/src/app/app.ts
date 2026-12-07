import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { PendingGameCloseService } from './core/services/pending-game-close.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  public readonly title = signal('dacs-pasapalabra');

  constructor() {
    inject(PendingGameCloseService).retryPending();
  }
}
