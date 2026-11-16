/**
 * Roz Pick palette — Argon Design System (Creative Tim) colours:
 * navy #172B4D, indigo #5E72E4 → purple #825EE4 gradient, success #2DCE89,
 * info #11CDEF, warning #FB6340, danger #F5365C. The emerald logo pairs with
 * Argon "success" green, which is used for primary actions.
 */
export const Brand = {
  // backgrounds
  bg: '#172B4D',
  bgDeep: '#0F1E3D',
  bgElevated: '#1E2F5C',
  surface: 'rgba(255,255,255,0.08)',
  surfaceStrong: 'rgba(255,255,255,0.14)',
  border: 'rgba(255,255,255,0.16)',
  borderStrong: 'rgba(255,255,255,0.32)',

  // Argon core
  indigo: '#5E72E4',
  violet: '#825EE4',
  info: '#11CDEF',
  warning: '#FB6340',
  label: '#FE2472',

  // primary action (Argon success, matches the emerald logo)
  primary: '#2DCE89',
  primaryDeep: '#24B47E',
  primaryDark: '#1A8F63',
  primaryGlow: 'rgba(45,206,137,0.35)',
  primarySoft: 'rgba(45,206,137,0.16)',
  onPrimary: '#FFFFFF',

  // accents
  teal: '#11CDEF',
  gold: '#FFD600',
  goldSoft: 'rgba(255,214,0,0.16)',
  purple: '#B5A6FF',
  purpleSoft: 'rgba(130,94,228,0.22)',
  danger: '#F5365C',
  dangerSoft: 'rgba(245,54,92,0.14)',

  // text
  text: '#FFFFFF',
  textSecondary: '#D2D8F7',
  textMuted: '#9AA6D6',
} as const;

/** Argon card tokens (white cards on the gradient background). */
export const Card = {
  bg: '#FFFFFF',
  bgSoft: '#F7FAFC', // Argon "secondary" — inputs / inner wells
  title: '#172B4D', // Argon default (navy)
  text: '#525F7F', // Argon header/body
  muted: '#8898AA', // Argon muted
  border: '#E9ECEF',
  divider: '#EEF1F6',
  radius: 18,
  shadow: {
    shadowColor: '#32325D',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
} as const;

/** Argon "icon shape" colours: solid icon on a 12% tint of the same hue. */
export const IconShape = {
  primary: { fg: '#5E72E4', bg: 'rgba(94,114,228,0.12)' },
  success: { fg: '#2DCE89', bg: 'rgba(45,206,137,0.13)' },
  info: { fg: '#11CDEF', bg: 'rgba(17,205,239,0.13)' },
  warning: { fg: '#FB6340', bg: 'rgba(251,99,64,0.12)' },
  danger: { fg: '#F5365C', bg: 'rgba(245,54,92,0.12)' },
  gold: { fg: '#F5A524', bg: 'rgba(255,214,0,0.16)' },
  default: { fg: '#172B4D', bg: 'rgba(23,43,77,0.08)' },
} as const;
export type IconTone = keyof typeof IconShape;

export const BrandGradients = {
  primary: ['#5BE3A8', '#2DCE89', '#1AAE6F'] as const,
  argon: ['#5E72E4', '#825EE4'] as const,
  card: ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.04)'] as const,
  screen: ['#172B4D', '#3A4FB8', '#5E72E4', '#825EE4'] as const,
};
