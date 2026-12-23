import type { Config } from 'tailwindcss'
import colors from 'tailwindcss/colors'

/**
 * Design tokens are CSS custom properties (see `src/app/globals.css`).
 * Dark values live on `:root`; the light theme overrides them under `.light`.
 * Tailwind utilities only ever reference the variables, so switching themes is a
 * token swap — no component knows which theme is active.
 */
const token = (name: string) => `rgb(var(${name}) / <alpha-value>)`

const slate = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: {
      center: true,
      padding: '1.5rem',
      screens: { '2xl': '1200px' }
    },
    extend: {
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif'
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']
      },
      colors: {
        // Semantic surfaces. `line` = borders/dividers, `surface` = translucent
        // fills, `strong` = high-emphasis text (replaces raw `text-white`).
        line: token('--line'),
        surface: token('--surface'),
        strong: token('--strong'),
        ink: {
          950: token('--ink-950'),
          900: token('--ink-900'),
          800: token('--ink-800'),
          700: token('--ink-700')
        },
        slate: Object.fromEntries(slate.map((shade) => [shade, token(`--slate-${shade}`)])),
        // Accent text shades are only legible on a tinted chip in the dark theme;
        // the light theme swaps them for the darker end of the same ramp.
        indigo: {
          ...colors.indigo,
          100: token('--indigo-100'),
          200: token('--indigo-200'),
          300: token('--indigo-300')
        },
        violet: { ...colors.violet, 300: token('--violet-300') },
        fuchsia: { ...colors.fuchsia, 300: token('--fuchsia-300') },
        emerald: { ...colors.emerald, 200: token('--emerald-200'), 300: token('--emerald-300') },
        amber: { ...colors.amber, 100: token('--amber-100'), 300: token('--amber-300') },
        rose: { ...colors.rose, 200: token('--rose-200'), 300: token('--rose-300') }
      },
      boxShadow: {
        glow: 'var(--shadow-glow)',
        card: 'var(--shadow-card)',
        soft: 'var(--shadow-soft)'
      },
      borderRadius: {
        '4xl': '2rem'
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-14px)' }
        },
        aurora: {
          '0%': { transform: 'translate(-10%, -6%) scale(1)' },
          '50%': { transform: 'translate(8%, 6%) scale(1.15)' },
          '100%': { transform: 'translate(-10%, -6%) scale(1)' }
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' }
        }
      },
      animation: {
        'fade-up': 'fade-up 0.7s cubic-bezier(0.22,1,0.36,1) both',
        float: 'float 7s ease-in-out infinite',
        aurora: 'aurora 18s ease-in-out infinite',
        shimmer: 'shimmer 2.5s linear infinite'
      }
    }
  },
  plugins: []
} satisfies Config
