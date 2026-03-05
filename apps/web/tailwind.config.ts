import type { Config } from 'tailwindcss';
import {
  colorTokens,
  effectTokens,
  shadowTokens,
  spacingTokens,
  typographyTokens,
} from '../../packages/ui/src/tokens/design-tokens';

const boxShadow = {
  'glow-sm': shadowTokens.glowSm,
  'glow-md': shadowTokens.glowMd,
  'glow-lg': shadowTokens.glowLg,
  'glow-blue': shadowTokens.glowBlue,
  'glow-neon': shadowTokens.glowNeon,
  'inner-panel': shadowTokens.innerPanel,
} as const;

export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
    '../../packages/ui/src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: colorTokens.bg,
        text: colorTokens.text,
        accent: colorTokens.accent,
        state: colorTokens.state,
        border: colorTokens.border,
        rank: colorTokens.rank,

        // Backward-compatible aliases for existing classes.
        solo: {
          bg: colorTokens.bg.canvas,
          surface: colorTokens.bg.surface,
          'surface-light': colorTokens.bg.elevated,
          border: colorTokens.border.subtle,
          'border-glow': colorTokens.border.accent,
        },
        neon: {
          blue: colorTokens.accent.secondary,
          purple: colorTokens.accent.primary,
          violet: colorTokens.accent.violet,
          pink: colorTokens.accent.tertiary,
          cyan: colorTokens.accent.cyan,
          green: colorTokens.state.success,
          amber: colorTokens.state.warning,
          red: colorTokens.state.error,
        },
      },
      fontFamily: typographyTokens.fontFamily,
      fontSize: typographyTokens.fontSize,
      lineHeight: typographyTokens.lineHeight,
      letterSpacing: typographyTokens.letterSpacing,
      spacing: spacingTokens,
      boxShadow,
      backgroundImage: {
        'gradient-radial': effectTokens.backgroundImage.radial,
        'gradient-dark': effectTokens.backgroundImage.dark,
        'gradient-card': effectTokens.backgroundImage.card,
        'gradient-accent': effectTokens.backgroundImage.accent,
      },
      animation: {
        'glow-pulse': effectTokens.animation.glowPulse,
        'slide-up': effectTokens.animation.slideUp,
        'slide-down': effectTokens.animation.slideDown,
        'fade-in': effectTokens.animation.fadeIn,
        'xp-fill': effectTokens.animation.xpFill,
        'level-up': effectTokens.animation.levelUp,
        float: effectTokens.animation.float,
        shimmer: effectTokens.animation.shimmer,
      },
      keyframes: effectTokens.keyframes,
    },
  },
  plugins: [],
} satisfies Config;
