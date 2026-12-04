import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { App } from './app';
import { KeycloakService } from './core/services/keycloak.service';
import { UserService } from './core/services/user.service';

describe('App', () => {
  let keycloakServiceMock: {
    isLoggedIn: ReturnType<typeof vi.fn>;
    hasRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    getUsername: ReturnType<typeof vi.fn>;
  };

  let userServiceMock: {
    currentUser: ReturnType<typeof signal>;
    profileLoadState: ReturnType<typeof signal>;
  };

  beforeEach(async () => {
    keycloakServiceMock = {
      isLoggedIn: vi.fn().mockReturnValue(false),
      hasRole: vi.fn().mockReturnValue(false),
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      getUsername: vi.fn().mockReturnValue(''),
    };

    userServiceMock = {
      currentUser: signal(null),
      profileLoadState: signal('idle'),
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: KeycloakService, useValue: keycloakServiceMock },
        { provide: UserService, useValue: userServiceMock },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('debe crear la aplicación correctamente', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('debe renderizar el navbar arcade y el contenedor router-outlet', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-navbar')).toBeTruthy();
    expect(compiled.querySelector('.arcade-main-container')).toBeTruthy();
  });
});
