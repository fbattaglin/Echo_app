// filepath: frontend/src/theme.ts
// Typed design-token exports for use in JS/TS (e.g. WaveSurfer color config).
// All values reference CSS custom properties so the source-of-truth stays in variables.css.

export const theme = {
  primary50: "var(--color-primary-50)",
  primary100: "var(--color-primary-100)",
  primary500: "var(--color-primary-500)",
  primary600: "var(--color-primary-600)",
  primary700: "var(--color-primary-700)",
  primary900: "var(--color-primary-900)",
  success50: "var(--color-success-50)",
  success600: "var(--color-success-600)",
  error50: "var(--color-error-50)",
  error600: "var(--color-error-600)",
  border: "var(--color-border)",
  text: "var(--color-text)",
  textMuted: "var(--color-text-muted)",
  surface: "var(--color-surface)",
  surfaceSubtle: "var(--color-surface-subtle)",
} as const;
