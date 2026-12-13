import type { Config } from 'tailwindcss';

/**
 * Design tokens live here and nowhere else.
 *
 * The palette is warm paper + ink with a single violet accent and a coral
 * highlight. Category colours stay distinguishable without competing with the
 * accent, and every text/background pair below meets WCAG AA.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f2ea',
        surface: '#fffdf9',
        ink: {
          DEFAULT: '#1b1726',
          soft: '#4a4458',
          mute: '#7b7388',
        },
        line: '#e3dcd1',
        brand: {
          50: '#f1efff',
          100: '#e4e0ff',
          500: '#5b3df5',
          600: '#4a2ee0',
          700: '#3c24b8',
        },
        coral: {
          100: '#ffe7e0',
          500: '#ff6b4a',
          600: '#e2502f',
        },
        success: {
          100: '#dcf5e8',
          600: '#1d7a4c',
        },
        danger: {
          100: '#ffe3e3',
          600: '#c02b2b',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'Times New Roman', 'serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(27, 23, 38, 0.04), 0 12px 32px -18px rgba(27, 23, 38, 0.25)',
        lift: '0 2px 4px rgba(27, 23, 38, 0.06), 0 24px 48px -20px rgba(27, 23, 38, 0.35)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        rise: 'rise 500ms cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.4s linear infinite',
        'fade-in': 'fade-in 200ms ease-out both',
        'scale-in': 'scale-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
} satisfies Config;
