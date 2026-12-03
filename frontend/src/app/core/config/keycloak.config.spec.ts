import { KeycloakServerConfig } from 'keycloak-js';
import { describe, expect, it } from 'vitest';
import { keycloakConfig, keycloakInitOptions } from './keycloak.config';

describe('Keycloak Config', () => {
  it('should have valid KeycloakConfig matching the environment', () => {
    const config = keycloakConfig as KeycloakServerConfig;
    expect(config.url).toBe('https://pasapalabra.bet/auth');
    expect(config.realm).toBe('pasapalabra');
    expect(config.clientId).toBe('pasapalabra-frontend');
  });

  it('should have keycloakInitOptions with PKCE S256 and check-sso', () => {
    expect(keycloakInitOptions.onLoad).toBe('check-sso');
    expect(keycloakInitOptions.silentCheckSsoRedirectUri).toContain('/silent-check-sso.html');
    expect(keycloakInitOptions.checkLoginIframe).toBe(false);
    expect(keycloakInitOptions.pkceMethod).toBe('S256');
  });
});
