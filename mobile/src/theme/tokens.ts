// Design tokens. Dark is the reference look (sampled from the reference screenshots,
// see docs/SPEC.md section 2); light is APEX's own counterpart for More → Appearance.

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  accentPurple: string;
  accentGreen: string;
  accentBlue: string;
  accentYellow: string;
  danger: string;
  /** Background of the set row being edited in the logger. */
  activeRow: string;
  /** Tint layered over the blurred tab bar. */
  tabBarTint: string;
  /** Pill behind the selected tab. */
  tabActive: string;
  scrim: string;
};

export const dark: Palette = {
  bg: '#0B0B0B',
  surface: '#141414',
  surface2: '#1E1E1E',
  border: '#252525',
  textPrimary: '#FCFCFC',
  textSecondary: '#8A8A8A',
  textMuted: '#515152',
  primaryBtnBg: '#FCFCFC',
  primaryBtnText: '#0B0B0B',
  accentPurple: '#9838E0',
  accentGreen: '#00D088',
  accentBlue: '#204098',
  accentYellow: '#F8D848',
  danger: '#E5484D',
  activeRow: '#204098',
  tabBarTint: 'rgba(22,22,22,0.9)',
  tabActive: 'rgba(255,255,255,0.12)',
  scrim: 'rgba(0,0,0,0.6)',
};

export const light: Palette = {
  bg: '#F4F4F2',
  surface: '#FFFFFF',
  surface2: '#ECECEA',
  border: '#E0E0DD',
  textPrimary: '#0B0B0B',
  textSecondary: '#6B6B6B',
  textMuted: '#A6A6A3',
  primaryBtnBg: '#0B0B0B',
  primaryBtnText: '#FCFCFC',
  accentPurple: '#8429CC',
  accentGreen: '#00A36B',
  accentBlue: '#2D55C8',
  accentYellow: '#C9A400',
  danger: '#D93036',
  activeRow: '#DCE5FB',
  tabBarTint: 'rgba(255,255,255,0.9)',
  tabActive: 'rgba(0,0,0,0.07)',
  scrim: 'rgba(0,0,0,0.35)',
};

export const radius = { card: 16, button: 14, pill: 999, chip: 10, cell: 8 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Font family names registered in the root layout. */
export const font = {
  regular: 'Satoshi-Regular',
  medium: 'Satoshi-Medium',
  bold: 'Satoshi-Bold',
  black: 'Satoshi-Black',
} as const;

export const type = {
  hero: { fontFamily: font.black, fontSize: 36, lineHeight: 40, letterSpacing: -0.8 },
  title: { fontFamily: font.bold, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  heading: { fontFamily: font.bold, fontSize: 20, lineHeight: 24, letterSpacing: -0.2 },
  bodyStrong: { fontFamily: font.medium, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 17 },
  label: { fontFamily: font.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  stat: { fontFamily: font.bold, fontSize: 26, lineHeight: 30, letterSpacing: -0.5, fontVariant: ['tabular-nums' as const] },
  number: { fontFamily: font.black, fontSize: 64, lineHeight: 68, letterSpacing: -2, fontVariant: ['tabular-nums' as const] },
} as const;

export type TypeVariant = keyof typeof type;
