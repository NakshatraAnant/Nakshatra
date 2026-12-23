/** Colours of the platform's design system (src/web/styles/app.css): deep indigo ground, warm text, ember for the one main action. */
export const dark = {
  bg: '#0f1230', bgDeep: '#0b0d26', surface: '#151939', surface2: '#1c2048', surface3: '#252a5a', line: 'rgba(239,232,218,0.12)', lineStrong: 'rgba(239,232,218,0.24)',
  text: '#efe8da', text2: '#cfc8d8', text3: '#a7a3c1', accent: '#f38c48', accentInk: '#0f1230', accentText: '#f6a26a', violet: '#afacff', celestial: '#69c1fc',
  success: '#7ccd8e', danger: '#f08a84', warning: '#e4ac59', scrim: 'rgba(5,6,24,0.7)',
};
export type Colors = typeof dark;
export const light: Colors = {
  bg: '#eceef6', bgDeep: '#e2e5f1', surface: '#f8f9fd', surface2: '#e2e5f1', surface3: '#d5d9ea', line: 'rgba(22,26,67,0.14)', lineStrong: 'rgba(22,26,67,0.28)',
  text: '#161a43', text2: '#343964', text3: '#4c517e', accent: '#9a4410', accentInk: '#f8f9fd', accentText: '#8a3c0d', violet: '#5d4bb0', celestial: '#225585',
  success: '#22603f', danger: '#963b22', warning: '#6f4f19', scrim: 'rgba(15,18,48,0.55)',
};
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 10, m: 14, l: 22, pill: 999 } as const;
export const DISPLAY = 'TiroDevanagariHindi_400Regular';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
