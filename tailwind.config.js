/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Matched precisely to Najam Online Workshop logo gradient (deep teal -> midnight navy)
        navy: {
          950: '#040B14',
          900: '#071B22',
          850: '#09242B',
          800: '#0C2F36',
          700: '#13424A',
          600: '#1B5A63',
        },
        tealbrand: {
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          900: '#0B3338',
        },
        // Signal Amber-Gold arc from logo
        gold: {
          200: '#FDE8B0',
          300: '#FAD175',
          400: '#F5B335',
          500: '#E89D1B',
          600: '#C47E0E',
          700: '#945B07',
        },
        // Signal Green arc from logo
        brandgreen: {
          300: '#6EE799',
          400: '#34D36B',
          500: '#22C55E',
          600: '#16A34A',
        },
        ivory: {
          50: '#F8FAFC',
          100: '#EEF3F6',
          200: '#CFDCE2',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        gold: '0 12px 40px -10px rgba(245, 179, 53, 0.28)',
        'gold-lg': '0 24px 64px -16px rgba(245, 179, 53, 0.34)',
        teal: '0 20px 55px -20px rgba(13, 148, 136, 0.35)',
        card: '0 20px 50px -20px rgba(0, 0, 0, 0.72)',
      },
    },
  },
  plugins: [],
};
