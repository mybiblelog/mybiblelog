// Support code for the dev-only /design-system page. Production builds drop that
// route, and nothing else imports this module.

export type Rgba = [number, number, number, number];

export type Token = {
  name: string;
  /** Declared values. `dark` is null when the dark theme doesn't override the token. */
  light: string | null;
  dark: string | null;
  /** Computed value under the active theme. */
  resolved: string;
  /** Contrast ratios under the active theme; null when the token isn't a color. */
  contrast: { white: number; surface: number } | null;
};

const WHITE: Rgba = [255, 255, 255, 1];

export const parseRgb = (value: string): Rgba | null => {
  const match = value.match(/rgba?\(([^)]+)\)/);
  if (!match?.[1]) { return null; }
  const [r = 0, g = 0, b = 0, a = 1] = match[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return [r, g, b, a];
};

const luminance = ([r, g, b]: Rgba) => {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** WCAG 2 contrast of `fg` painted over an opaque `bg`, truncated so a near miss never reads as a pass. */
export const contrastRatio = (fg: Rgba, bg: Rgba): number => {
  const [r, g, b, a] = fg;
  const painted: Rgba = [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a), 1];
  const [hi, lo] = [luminance(painted), luminance(bg)].sort((x, y) => y - x) as [number, number];
  return Math.floor(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};

export const contrastGrade = (ratio: number) => {
  if (ratio >= 4.5) { return { label: 'AA', className: 'ds-aa' }; }
  if (ratio >= 3) { return { label: 'AA large', className: 'ds-aa-large' }; }
  return { label: 'fail', className: 'ds-fail' };
};

const resolveColor = (probe: HTMLElement, name: string): Rgba | null => {
  probe.style.color = `var(${name})`;
  return parseRgb(getComputedStyle(probe).color);
};

export const colorPairContrast = (probe: HTMLElement, fg: string, bg: string): number => {
  const fgColor = resolveColor(probe, fg);
  const bgColor = resolveColor(probe, bg);
  return fgColor && bgColor ? contrastRatio(fgColor, bgColor) : 0;
};

const flattenStyleRules = (rules: CSSRuleList): CSSStyleRule[] =>
  Array.from(rules).flatMap((rule) => {
    if (rule instanceof CSSStyleRule) { return [rule]; }
    return 'cssRules' in rule ? flattenStyleRules((rule as CSSGroupingRule).cssRules) : [];
  });

/** Rules of the stylesheet that declares the tokens, so devtools' own variables are left out. */
const readDesignSystemRules = (): CSSStyleRule[] => {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSStyleRule[];
    try { rules = flattenStyleRules(sheet.cssRules); }
    catch { continue; } // cross-origin sheet (Google Fonts)
    if (rules.some(rule => rule.selectorText === ':root' && rule.style.getPropertyValue('--mbl-bg'))) {
      return rules;
    }
  }
  return [];
};

const readDeclarations = (rules: CSSStyleRule[], selector: RegExp): Map<string, string> => {
  const declarations = new Map<string, string>();
  for (const rule of rules.filter(({ selectorText }) => selector.test(selectorText))) {
    for (const name of Array.from(rule.style).filter(prop => prop.startsWith('--'))) {
      declarations.set(name, rule.style.getPropertyValue(name).trim());
    }
  }
  return declarations;
};

export const readTokens = (probe: HTMLElement): Token[] => {
  const rules = readDesignSystemRules();
  const light = readDeclarations(rules, /^:root$/);
  const dark = readDeclarations(rules, /^\[data-theme="?dark"?\]$/);
  const computed = getComputedStyle(document.documentElement);
  const surface = resolveColor(probe, '--mbl-bg') ?? WHITE;

  return [...new Set([...light.keys(), ...dark.keys()])].sort().map((name) => {
    const resolved = computed.getPropertyValue(name).trim();
    const rgb = resolved && CSS.supports('color', resolved) ? resolveColor(probe, name) : null;
    return {
      name,
      light: light.get(name) ?? null,
      dark: dark.get(name) ?? null,
      resolved,
      contrast: rgb && { white: contrastRatio(rgb, WHITE), surface: contrastRatio(rgb, surface) },
    };
  });
};

export type FontKey = 'system' | 'inter' | 'source' | 'literata' | 'noto';

export type FontOption = {
  label: string;
  note: string;
  korean: string;
  /** Google Fonts `family` params. */
  families: string[];
  ui: string;
  display: string;
  reading: string;
  features?: string;
};

const SYSTEM_STACK = 'BlinkMacSystemFont, -apple-system, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", Helvetica, Arial, sans-serif';
const SOURCE_SERIF = '"Source Serif 4", Georgia, serif';
const LITERATA = '"Literata", Georgia, serif';
const NOTO_SERIF = '"Noto Serif", "Noto Sans KR", Georgia, serif';
const INTER = '"Inter", system-ui, sans-serif';

export const FONT_OPTIONS: Record<FontKey, FontOption> = {
  system: {
    label: 'System (current)',
    note: 'No download, but looks different on every platform.',
    korean: 'System font',
    families: [],
    ui: SYSTEM_STACK,
    display: SYSTEM_STACK,
    reading: SYSTEM_STACK,
  },
  inter: {
    label: 'Inter',
    note: 'One sans family for everything, with alternate glyphs cv11 and ss01.',
    korean: 'System fallback',
    families: ['Inter:opsz,wght@14..32,400..800'],
    ui: INTER,
    display: INTER,
    reading: INTER,
    features: '"cv11", "ss01"',
  },
  source: {
    label: 'Source Sans 3 + Source Serif 4',
    note: 'Sans UI, serif headings and scripture.',
    korean: 'System fallback',
    families: ['Source+Sans+3:wght@400..800', 'Source+Serif+4:opsz,wght@8..60,400..700'],
    ui: '"Source Sans 3", system-ui, sans-serif',
    display: SOURCE_SERIF,
    reading: SOURCE_SERIF,
  },
  literata: {
    label: 'Nunito Sans + Literata',
    note: 'Sans UI, serif headings and scripture. Literata was drawn for e-books.',
    korean: 'System fallback',
    families: ['Nunito+Sans:opsz,wght@6..12,400..800', 'Literata:opsz,wght@7..72,400..700'],
    ui: '"Nunito Sans", system-ui, sans-serif',
    display: LITERATA,
    reading: LITERATA,
  },
  noto: {
    label: 'Noto Sans + Noto Serif',
    note: 'Sans UI, serif headings and scripture. The only pairing here that loads its own Korean.',
    korean: 'Noto Sans KR',
    families: ['Noto+Sans:wght@400..800', 'Noto+Serif:wght@400..700', 'Noto+Sans+KR:wght@400..700'],
    ui: '"Noto Sans", "Noto Sans KR", system-ui, sans-serif',
    display: NOTO_SERIF,
    reading: NOTO_SERIF,
  },
};

export const GOOGLE_FONTS_HREF = `https://fonts.googleapis.com/css2?${
  Object.values(FONT_OPTIONS).flatMap(option => option.families).map(family => `family=${family}`).join('&')
}&display=swap`;

/** Applies a candidate document-wide. The `html` prefix outranks global.css whatever the load order. */
export const buildFontCss = ({ ui, display, reading, features }: FontOption): string => `
html :is(body, button, input, optgroup, select, textarea) {
  font-family: ${ui};${features ? `\n  font-feature-settings: ${features};` : ''}
}

html :is(.mbl-title, .mbl-modal__title, .mbl-content :is(h1, h2, h3, h4, h5, h6)) {
  font-family: ${display};
}

html .ds-scripture {
  font-family: ${reading};
}
`.trim();

/**
 * Limits the proposed stylesheet to `.ds-next`, leaving `.ds-current` islands
 * alone. `@scope` adds no specificity, so the preview cascades exactly as the
 * file would if it were imported last.
 */
export const scopeProposedCss = (css: string): string =>
  `@scope (.ds-next) to (.ds-current) {\n${css.replaceAll(':root', ':scope')}\n}`;
