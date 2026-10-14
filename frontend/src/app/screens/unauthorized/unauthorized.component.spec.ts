import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakService } from '../../core/services/keycloak.service';
import { UnauthorizedComponent } from './unauthorized.component';

describe('UnauthorizedComponent', () => {
  let component: UnauthorizedComponent;
  let fixture: ComponentFixture<UnauthorizedComponent>;
  let routerMock: { navigate: ReturnType<typeof vi.fn> };
  let keycloakServiceMock: { logout: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    routerMock = { navigate: vi.fn() };
    keycloakServiceMock = { logout: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [UnauthorizedComponent],
      providers: [
        { provide: Router, useValue: routerMock },
        { provide: KeycloakService, useValue: keycloakServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UnauthorizedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the unauthorized component', () => {
    expect(component).toBeTruthy();
  });

  it('should render 403 message', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('403 - Acceso No Autorizado');
  });

  it('should navigate to home on goHome()', () => {
    component.goHome();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/']);
  });

  it('should trigger logout on logout()', () => {
    component.logout();
    expect(keycloakServiceMock.logout).toHaveBeenCalledTimes(1);
  });
});
