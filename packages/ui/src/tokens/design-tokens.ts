export const colorTokens = {
  bg: {
    canvas: '#070b12',
    surface: '#0f1724',
    elevated: '#182235',
    overlay: '#04070d',
  },
  text: {
    primary: '#f3f7fb',
    secondary: '#d6e2f2',
    muted: '#95a7bf',
    dim: '#6d7f98',
    inverse: '#060b12',
  },
  accent: {
    primary: '#f97316',
    secondary: '#22d3ee',
    violet: '#38bdf8',
    tertiary: '#ef4444',
    cyan: '#06b6d4',
  },
  state: {
    success: '#22c55e',
    warning: '#f59e0b',
    error: '#f43f5e',
    info: '#38bdf8',
  },
  border: {
    subtle: '#28364c',
    strong: '#3d4e6a',
    accent: '#f97316',
  },
  rank: {
    E: '#94a3b8',
    D: '#38bdf8',
    C: '#22c55e',
    B: '#14b8a6',
    A: '#f97316',
    S: '#ef4444',
  },
} as const;

export const typographyTokens = {
  fontFamily: {
    sans: ['Space Grotesk', 'Manrope', 'Segoe UI', 'sans-serif'],
    mono: ['IBM Plex Mono', 'JetBrains Mono', 'monospace'],
    display: ['Bebas Neue', 'Sora', 'Space Grotesk', 'sans-serif'],
  },
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],
    sm: ['0.875rem', { lineHeight: '1.25rem' }],
    base: ['1rem', { lineHeight: '1.5rem' }],
    lg: ['1.125rem', { lineHeight: '1.75rem' }],
    xl: ['1.25rem', { lineHeight: '1.75rem' }],
    '2xl': ['1.5rem', { lineHeight: '2rem' }],
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
    '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
  },
  lineHeight: {
    tight: '1.15',
    snug: '1.3',
    normal: '1.5',
    relaxed: '1.7',
  },
  letterSpacing: {
    tight: '-0.01em',
    normal: '0em',
    wide: '0.04em',
    wider: '0.08em',
  },
} as const;

export const spacingTokens = {
  0: '0',
  0.5: '0.125rem',
  1: '0.25rem',
  1.5: '0.375rem',
  2: '0.5rem',
  2.5: '0.625rem',
  3: '0.75rem',
  3.5: '0.875rem',
  4: '1rem',
  5: '1.25rem',
  6: '1.5rem',
  7: '1.75rem',
  8: '2rem',
  9: '2.25rem',
  10: '2.5rem',
  11: '2.75rem',
  12: '3rem',
  14: '3.5rem',
  16: '4rem',
  20: '5rem',
  24: '6rem',
  28: '7rem',
  32: '8rem',
} as const;

export const shadowTokens = {
  glowSm: '0 8px 20px rgba(249, 115, 22, 0.16)',
  glowMd: '0 14px 32px rgba(249, 115, 22, 0.2)',
  glowLg: '0 20px 46px rgba(249, 115, 22, 0.24)',
  glowBlue: '0 14px 30px rgba(34, 211, 238, 0.2)',
  glowNeon: '0 10px 22px rgba(34, 211, 238, 0.16), 0 18px 36px rgba(249, 115, 22, 0.15)',
  innerPanel: 'inset 0 1px 0 rgba(255, 255, 255, 0.04), inset 0 -1px 0 rgba(6, 10, 18, 0.4)',
} as const;

export const effectTokens = {
  backgroundImage: {
    radial: 'radial-gradient(var(--tw-gradient-stops))',
    dark: 'linear-gradient(145deg, #060a11 0%, #0f1724 52%, #182235 100%)',
    card: 'linear-gradient(155deg, rgba(24,34,53,0.86) 0%, rgba(12,20,33,0.92) 100%)',
    accent: 'linear-gradient(135deg, #f97316 0%, #22d3ee 100%)',
  },
  animation: {
    glowPulse: 'glow-pulse 2s ease-in-out infinite',
    slideUp: 'slide-up 0.3s ease-out',
    slideDown: 'slide-down 0.3s ease-out',
    fadeIn: 'fade-in 0.3s ease-out',
    xpFill: 'xp-fill 1s ease-out',
    levelUp: 'level-up 0.6s cubic-bezier(0.68, -0.55, 0.27, 1.55)',
    float: 'float 3s ease-in-out infinite',
    shimmer: 'shimmer 2s linear infinite',
  },
  keyframes: {
    'glow-pulse': {
      '0%, 100%': { boxShadow: '0 0 0 rgba(249, 115, 22, 0)' },
      '50%': { boxShadow: '0 0 26px rgba(249, 115, 22, 0.45)' },
    },
    'slide-up': {
      '0%': { transform: 'translateY(10px)', opacity: '0' },
      '100%': { transform: 'translateY(0)', opacity: '1' },
    },
    'slide-down': {
      '0%': { transform: 'translateY(-10px)', opacity: '0' },
      '100%': { transform: 'translateY(0)', opacity: '1' },
    },
    'fade-in': {
      '0%': { opacity: '0' },
      '100%': { opacity: '1' },
    },
    'xp-fill': {
      '0%': { width: '0%' },
      '100%': { width: 'var(--xp-width)' },
    },
    'level-up': {
      '0%': { transform: 'scale(1)' },
      '50%': { transform: 'scale(1.2)' },
      '100%': { transform: 'scale(1)' },
    },
    float: {
      '0%, 100%': { transform: 'translateY(0)' },
      '50%': { transform: 'translateY(-10px)' },
    },
    shimmer: {
      '0%': { backgroundPosition: '-200% 0' },
      '100%': { backgroundPosition: '200% 0' },
    },
  },
} as const;

export const designTokens = {
  color: colorTokens,
  typography: typographyTokens,
  spacing: spacingTokens,
  shadow: shadowTokens,
  effects: effectTokens,
} as const;

export type ColorTokens = typeof colorTokens;
export type TypographyTokens = typeof typographyTokens;
export type SpacingTokens = typeof spacingTokens;
export type ShadowTokens = typeof shadowTokens;
export type EffectTokens = typeof effectTokens;

export type ColorTokenGroup = keyof typeof colorTokens;
export type ColorTokenName<G extends ColorTokenGroup = ColorTokenGroup> =
  keyof (typeof colorTokens)[G];

export type FontFamilyToken = keyof typeof typographyTokens.fontFamily;
export type FontSizeToken = keyof typeof typographyTokens.fontSize;
export type LineHeightToken = keyof typeof typographyTokens.lineHeight;
export type LetterSpacingToken = keyof typeof typographyTokens.letterSpacing;

export type SpacingToken = keyof typeof spacingTokens;
export type ShadowToken = keyof typeof shadowTokens;

export type DesignTokens = typeof designTokens;
