import { TestBed } from '@angular/core/testing';
import { KeycloakService as KeycloakAngular } from 'keycloak-angular';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { KeycloakService } from './keycloak.service';

describe('KeycloakService Facade', () => {
  let service: KeycloakService;
  let keycloakAngularMock: {
    init: ReturnType<typeof vi.fn>;
    isLoggedIn: ReturnType<typeof vi.fn>;
    loadUserProfile: ReturnType<typeof vi.fn>;
    getUserRoles: ReturnType<typeof vi.fn>;
    isUserInRole: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
    getToken: ReturnType<typeof vi.fn>;
    getUsername: ReturnType<typeof vi.fn>;
    isTokenExpired: ReturnType<typeof vi.fn>;
    updateToken: ReturnType<typeof vi.fn>;
    clearToken: ReturnType<typeof vi.fn>;
    getKeycloakInstance: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    keycloakAngularMock = {
      init: vi.fn().mockResolvedValue(true),
      isLoggedIn: vi.fn().mockReturnValue(true),
      loadUserProfile: vi.fn().mockResolvedValue({
        id: '123',
        username: 'testuser',
        email: 'test@pasapalabra.bet',
        firstName: 'Test',
        lastName: 'User',
      }),
      getUserRoles: vi.fn().mockReturnValue(['ROLE_USER', 'ROLE_ADMIN']),
      isUserInRole: vi.fn().mockImplementation((role: string) => role === 'ROLE_USER'),
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      getToken: vi.fn().mockResolvedValue('jwt-mock-token-xyz'),
      getUsername: vi.fn().mockReturnValue('testuser'),
      isTokenExpired: vi.fn().mockReturnValue(false),
      updateToken: vi.fn().mockResolvedValue(true),
      clearToken: vi.fn(),
      getKeycloakInstance: vi.fn().mockReturnValue({
        tokenParsed: { preferred_username: 'testuser' },
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        KeycloakService,
        { provide: KeycloakAngular, useValue: keycloakAngularMock },
      ],
    });

    service = TestBed.inject(KeycloakService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('init', () => {
    it('should initialize keycloak with configured options and return true', async () => {
      const result = await service.init();
      expect(result).toBe(true);
      expect(keycloakAngularMock.init).toHaveBeenCalledTimes(1);
    });

    it('should catch error and return false if initialization fails', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      keycloakAngularMock.init.mockRejectedValueOnce(new Error('Init failed'));
      const result = await service.init();
      expect(result).toBe(false);
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });

  describe('isLoggedIn', () => {
    it('should return true when user has active session', () => {
      keycloakAngularMock.isLoggedIn.mockReturnValue(true);
      expect(service.isLoggedIn()).toBe(true);
    });

    it('should return false when user is not logged in', () => {
      keycloakAngularMock.isLoggedIn.mockReturnValue(false);
      expect(service.isLoggedIn()).toBe(false);
    });
  });

  describe('getUserProfile', () => {
    it('should return user profile when logged in', async () => {
      const profile = await service.getUserProfile();
      expect(profile).toBeTruthy();
      expect(profile?.username).toBe('testuser');
      expect(keycloakAngularMock.loadUserProfile).toHaveBeenCalledTimes(1);
    });

    it('should return null when not logged in', async () => {
      keycloakAngularMock.isLoggedIn.mockReturnValue(false);
      const profile = await service.getUserProfile();
      expect(profile).toBeNull();
      expect(keycloakAngularMock.loadUserProfile).not.toHaveBeenCalled();
    });

    it('should return null if loadUserProfile throws an error', async () => {
      keycloakAngularMock.loadUserProfile.mockRejectedValueOnce(new Error('Network error'));
      const profile = await service.getUserProfile();
      expect(profile).toBeNull();
    });
  });

  describe('getUserRoles', () => {
    it('should return array of user roles', () => {
      const roles = service.getUserRoles();
      expect(roles).toEqual(['ROLE_USER', 'ROLE_ADMIN']);
      expect(keycloakAngularMock.getUserRoles).toHaveBeenCalledWith(true);
    });

    it('should return empty array if error occurs', () => {
      keycloakAngularMock.getUserRoles.mockImplementationOnce(() => {
        throw new Error('Not ready');
      });
      const roles = service.getUserRoles();
      expect(roles).toEqual([]);
    });
  });

  describe('hasRole', () => {
    it('should return true if user has the specified role', () => {
      expect(service.hasRole('ROLE_USER')).toBe(true);
      expect(keycloakAngularMock.isUserInRole).toHaveBeenCalledWith('ROLE_USER', undefined);
    });

    it('should return false if user does not have the specified role', () => {
      expect(service.hasRole('ROLE_SUPERADMIN')).toBe(false);
    });
  });

  describe('login & logout', () => {
    it('should invoke keycloak.login with options', async () => {
      await service.login({ redirectUri: 'https://pasapalabra.bet/game' });
      expect(keycloakAngularMock.login).toHaveBeenCalledWith({
        redirectUri: 'https://pasapalabra.bet/game',
      });
    });

    it('should invoke keycloak.logout with redirectUri', async () => {
      await service.logout('https://pasapalabra.bet');
      expect(keycloakAngularMock.logout).toHaveBeenCalledWith('https://pasapalabra.bet');
    });
  });

  describe('getToken & getUsername', () => {
    it('should return bearer token from keycloak', async () => {
      const token = await service.getToken();
      expect(token).toBe('jwt-mock-token-xyz');
    });

    it('should return logged username', () => {
      expect(service.getUsername()).toBe('testuser');
    });

    it('should fallback to preferred_username in tokenParsed if getUsername throws', () => {
      keycloakAngularMock.getUsername.mockImplementationOnce(() => {
        throw new Error('Profile not loaded');
      });
      expect(service.getUsername()).toBe('testuser');
    });
  });

  describe('token expiration and update', () => {
    it('should check if token is expired', () => {
      expect(service.isTokenExpired()).toBe(false);
    });

    it('should update token when required', async () => {
      const updated = await service.updateToken(30);
      expect(updated).toBe(true);
      expect(keycloakAngularMock.updateToken).toHaveBeenCalledWith(30);
    });

    it('should clear token and credentials', () => {
      service.clearToken();
      expect(keycloakAngularMock.clearToken).toHaveBeenCalledTimes(1);
    });
  });
});
