export const DEVELOPER_CREDITS = {
  name: 'Facundo Gonzalez',
  role: 'Desarrollador de Software & Web',
  tagline: 'Desarrollo web a medida, catálogos online y sistemas de gestión.',
  whatsappDisplay: '+54 9 221 541-7887',
  whatsappDigits: '5492215417887',
  portfolioUrl: (import.meta.env.VITE_DEV_PORTFOLIO_URL || '').trim(),
} as const;

export interface DeveloperBannerPalette {
  primaryBg: string;
  primaryFg: string;
  primaryBorder: string;
  secondaryBg: string;
  secondaryFg: string;
  secondaryBorder: string;
  noteColor: string;
}

export interface DeveloperBannerOptions {
  projectName?: string;
  palette?: Partial<DeveloperBannerPalette>;
  force?: boolean;
}

type RgbColor = [number, number, number];

const DEFAULT_PALETTE: DeveloperBannerPalette = {
  primaryBg: '#2563eb',
  primaryFg: '#ffffff',
  primaryBorder: '#1d4ed8',
  secondaryBg: '#f1f5f9',
  secondaryFg: '#0f172a',
  secondaryBorder: '#e2e8f0',
  noteColor: '#2563eb',
};

let bannerPrinted = false;

function readCssToken(styles: CSSStyleDeclaration, names: readonly string[]): string | null {
  for (const name of names) {
    const value = styles.getPropertyValue(name).trim();
    if (value) {
      return value;
    }
  }
  return null;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseRgbChannel(token: string): number | null {
  const trimmed = token.trim();
  if (!trimmed) return null;

  if (trimmed.endsWith('%')) {
    const pct = Number(trimmed.slice(0, -1));
    return Number.isFinite(pct) ? clampByte((pct / 100) * 255) : null;
  }

  const num = Number(trimmed);
  return Number.isFinite(num) ? clampByte(num) : null;
}

function parseCssColorToRgb(color: string): RgbColor | null {
  const value = color.trim();
  if (!value) return null;

  if (value.startsWith('#')) {
    const hex = value.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if ([r, g, b].every((c) => Number.isFinite(c))) {
        return [r, g, b];
      }
      return null;
    }

    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if ([r, g, b].every((c) => Number.isFinite(c))) {
        return [r, g, b];
      }
      return null;
    }

    return null;
  }

  const rgbMatch = /^rgba?\((.+)\)$/i.exec(value);
  if (!rgbMatch) {
    return null;
  }

  const inner = rgbMatch[1].trim();
  const withoutAlpha = inner.split('/')[0].trim();
  const parts = withoutAlpha.includes(',')
    ? withoutAlpha.split(',').slice(0, 3)
    : withoutAlpha.split(/\s+/).slice(0, 3);

  if (parts.length < 3) {
    return null;
  }

  const r = parseRgbChannel(parts[0]);
  const g = parseRgbChannel(parts[1]);
  const b = parseRgbChannel(parts[2]);

  if (r === null || g === null || b === null) {
    return null;
  }

  return [r, g, b];
}

function linearizeChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance([r, g, b]: RgbColor): number {
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

function contrastRatio(a: RgbColor, b: RgbColor): number {
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function pickReadableForeground(bg: string, preferred?: string | null): string {
  const bgRgb = parseCssColorToRgb(bg);
  if (!bgRgb) {
    return preferred || '#ffffff';
  }

  if (preferred) {
    const preferredRgb = parseCssColorToRgb(preferred);
    if (preferredRgb && contrastRatio(bgRgb, preferredRgb) >= 4.5) {
      return preferred;
    }
  }

  const light: RgbColor = [255, 255, 255];
  const dark: RgbColor = [15, 23, 42];
  return contrastRatio(bgRgb, light) >= contrastRatio(bgRgb, dark) ? '#ffffff' : '#0f172a';
}

function pickNoteColor(candidates: readonly (string | null)[], fallback: string): string {
  let firstNonNull: string | null = null;

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (!firstNonNull) {
      firstNonNull = candidate;
    }

    const rgb = parseCssColorToRgb(candidate);
    if (rgb) {
      const lum = relativeLuminance(rgb);
      if (lum >= 0.1 && lum <= 0.7) {
        return candidate;
      }
    }
  }

  return firstNonNull || fallback;
}

export function resolveConsolePalette(
  overrides?: Partial<DeveloperBannerPalette>,
): DeveloperBannerPalette {
  const resolved: DeveloperBannerPalette = { ...DEFAULT_PALETTE };

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const styles = window.getComputedStyle(document.documentElement);

    const primaryBg =
      readCssToken(styles, ['--color-primary', '--primary', '--hud-cyan']) || resolved.primaryBg;
    const primaryFg = pickReadableForeground(
      primaryBg,
      readCssToken(styles, ['--color-primary-foreground', '--color-primary-fg']),
    );
    const primaryBorder =
      readCssToken(styles, [
        '--color-primary-hover',
        '--primary-hover',
        '--hud-cyan-dim',
        '--color-primary',
        '--primary',
        '--hud-cyan',
      ]) || primaryBg;

    const secondaryBg =
      readCssToken(styles, [
        '--color-surface-subtle',
        '--color-surface-soft',
        '--color-surface-elevated',
        '--color-surface',
        '--surface',
        '--hud-surface-strong',
        '--hud-surface',
        '--color-bg',
        '--bg',
        '--hud-bg',
      ]) || resolved.secondaryBg;
    const secondaryFg = pickReadableForeground(
      secondaryBg,
      readCssToken(styles, ['--color-text', '--text', '--hud-text']),
    );
    const secondaryBorder =
      readCssToken(styles, [
        '--color-border-strong',
        '--color-border',
        '--border',
        '--hud-border-bright',
        '--hud-border',
      ]) || primaryBg;

    const noteColor = pickNoteColor(
      [
        readCssToken(styles, ['--color-primary-soft']),
        readCssToken(styles, ['--color-accent', '--color-accent-gold', '--hud-amber', '--hud-cyan']),
        readCssToken(styles, ['--color-primary', '--primary']),
        readCssToken(styles, ['--color-text-muted', '--muted', '--hud-muted']),
      ],
      primaryBg,
    );

    resolved.primaryBg = primaryBg;
    resolved.primaryFg = primaryFg;
    resolved.primaryBorder = primaryBorder;
    resolved.secondaryBg = secondaryBg;
    resolved.secondaryFg = secondaryFg;
    resolved.secondaryBorder = secondaryBorder;
    resolved.noteColor = noteColor;
  }

  if (overrides) {
    for (const [key, value] of Object.entries(overrides) as [
      keyof DeveloperBannerPalette,
      string | undefined,
    ][]) {
      if (value !== undefined) {
        resolved[key] = value;
      }
    }
  }

  return resolved;
}

function resolveProjectName(explicitName?: string): string {
  const trimmedExplicit = explicitName?.trim();
  if (trimmedExplicit) {
    return trimmedExplicit;
  }

  const envName = (import.meta.env.VITE_APP_NAME || '').trim();
  if (envName) {
    return envName;
  }

  if (typeof document !== 'undefined') {
    const title = document.title.trim();
    if (title) {
      return title;
    }
  }

  return 'Aplicación Web';
}

export function printDeveloperConsoleBanner(
  projectNameOrOptions?: string | DeveloperBannerOptions,
): void {
  if (typeof window === 'undefined' || typeof console === 'undefined') {
    return;
  }

  const options: DeveloperBannerOptions =
    typeof projectNameOrOptions === 'string'
      ? { projectName: projectNameOrOptions }
      : projectNameOrOptions || {};

  if (bannerPrinted && !options.force) {
    return;
  }
  bannerPrinted = true;

  const projectName = resolveProjectName(options.projectName);
  const palette = resolveConsolePalette(options.palette);

  const lines = [
    `${projectName} · Diseño y desarrollo por ${DEVELOPER_CREDITS.name} (${DEVELOPER_CREDITS.role})`,
    `¿Te gustó este sitio y querés uno a medida? WhatsApp: ${DEVELOPER_CREDITS.whatsappDisplay} · https://wa.me/${DEVELOPER_CREDITS.whatsappDigits}`,
  ];

  if (DEVELOPER_CREDITS.portfolioUrl) {
    lines.push(`Portfolio: ${DEVELOPER_CREDITS.portfolioUrl}`);
  }

  console.log(
    `%c ${DEVELOPER_CREDITS.name.toUpperCase()} %c ${DEVELOPER_CREDITS.role} %c\n${lines.join('\n')}`,
    `background:${palette.primaryBg};color:${palette.primaryFg};padding:4px 10px;font-weight:700;letter-spacing:0.12em;border:1px solid ${palette.primaryBorder};border-radius:3px 0 0 3px;`,
    `background:${palette.secondaryBg};color:${palette.secondaryFg};padding:4px 10px;font-weight:600;border:1px solid ${palette.secondaryBorder};border-left:none;border-radius:0 3px 3px 0;`,
    `background:transparent;padding:0;color:${palette.noteColor};line-height:1.7;`,
  );
}
