/**
 * Extrae 1-2 iniciales limpias a partir de un username o email.
 */
export function getAvatarInitials(username: string | undefined | null): string {
  const clean = (username ?? 'J').trim();
  const base = clean.split('@')[0] || clean;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase() || 'JP';
}

/**
 * Genera una imagen SVG inline en Data URI con las iniciales del jugador
 * para usar como fallback cuando RoboHash no responde o está bloqueado.
 */
export function buildInitialsAvatarDataUri(username: string | undefined | null): string {
  const initials = getAvatarInitials(username);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#262633"/>
      <stop offset="100%" stop-color="#14141b"/>
    </linearGradient>
  </defs>
  <rect width="80" height="80" fill="url(#g)"/>
  <circle cx="40" cy="40" r="36" fill="none" stroke="#faa21f" stroke-opacity="0.35" stroke-width="2"/>
  <text x="40" y="48" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="26" font-weight="700" fill="#faa21f" letter-spacing="1">${initials}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Handler seguro para el evento (error) de <img> de avatares.
 * Evita loops infinitos marcando el elemento con dataset.fallbackApplied.
 */
export function applyAvatarFallback(event: Event, username: string | undefined | null): void {
  const img = event.target as HTMLImageElement | null;
  if (!img || img.dataset['fallbackApplied'] === 'true') {
    return;
  }
  img.dataset['fallbackApplied'] = 'true';
  img.src = buildInitialsAvatarDataUri(username);
}
