/** LOONS SANTA design tokens — single source of truth for colour, type, radius, motion. */
export const colors = {
  night: '#101B35',
  night2: '#17233E',
  nightDeep: '#0A1226',
  pine: '#173C37',
  pineLight: '#21524A',
  gold: '#D8AE61',
  goldSoft: '#E9CF98',
  ruby: '#B93643',
  rubyDeep: '#8E2532',
  snow: '#F5EBD6',
  white: '#FFFFFF',
  ink: '#0B1020',
} as const;

export const fonts = {
  display: '"Playfair Display Variable", "Playfair Display", Georgia, serif',
  body: '"Inter Variable", "Inter", system-ui, sans-serif',
  ui: '"Inter Variable", "Inter", system-ui, sans-serif',
  /** Code touches (Awards terminal, file tabs). */
  mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, Consolas, monospace',
} as const;

export const radii = { sm: 12, md: 20, lg: 28, pill: 999 } as const;

export const shadows = {
  soft: '0 20px 60px -20px rgba(0, 0, 0, 0.65)',
  lift: '0 30px 80px -24px rgba(0, 0, 0, 0.75)',
  goldGlow: '0 0 0 1px rgba(216, 174, 97, 0.35), 0 10px 40px -8px rgba(216, 174, 97, 0.45)',
  rubyGlow: '0 10px 36px -8px rgba(185, 54, 67, 0.6)',
} as const;

export const glass = {
  background: 'rgba(16, 27, 53, 0.58)',
  backdropFilter: 'blur(14px) saturate(140%)',
  border: '1px solid rgba(216, 174, 97, 0.16)',
} as const;

export const motion = {
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  durations: { fast: 0.25, base: 0.45, slow: 0.8 },
} as const;
