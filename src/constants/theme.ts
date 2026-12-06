/**
 * Centralized GainzAlgo Mobile design tokens.
 * Values mirror the public gainzalgo.com/charts mobile chrome.
 */
export const colors = {
  backgroundMain: '#0C0C0E',
  backgroundPanel: '#0C0C0C',
  backgroundSecondary: '#151515',
  backgroundInput: '#08080A',
  border: '#292930',
  borderSubtle: '#1C1C22',
  textPrimary: '#FFFFFF',
  textSecondary: '#89909C',
  textOnAccent: '#0C0C0E',
  accentGreen: '#54EF35',
  accentGreenMuted: 'rgba(84, 239, 53, 0.14)',
  accentGreenSoft: 'rgba(84, 239, 53, 0.08)',
  accentGreenBorder: 'rgba(84, 239, 53, 0.45)',
  candleBullish: '#2EE6A8',
  candleBearish: '#FF4D6D',
  signalBuy: '#19FF00',
  signalSell: '#FF0000',
  chartGrid: '#2B303A',
  overlay: 'rgba(0,0,0,0.28)',
  overlayStrong: 'rgba(0,0,0,0.5)',
  disabled: 'rgba(137, 144, 156, 0.45)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const typography = {
  badge: {
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.2,
  },
  label: {
    fontSize: 12,
    fontWeight: '500' as const,
  },
  title: {
    fontSize: 14,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 13,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 11,
    fontWeight: '400' as const,
  },
  micro: {
    fontSize: 10,
    fontWeight: '400' as const,
  },
  ohlc: {
    fontSize: 10,
    fontWeight: '400' as const,
  },
} as const;

export const radii = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

export const borders = {
  hairline: 1,
  thin: 1,
  accent: 1.5,
} as const;

export const controlHeights = {
  compact: 28,
  standard: 32,
  touch: 36,
  button: 34,
} as const;

export const iconSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
} as const;

export const shadows = {
  accentGlow: {
    shadowColor: colors.accentGreen,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  panelGlow: {
    shadowColor: colors.accentGreen,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
} as const;

export type ThemeColors = typeof colors;
