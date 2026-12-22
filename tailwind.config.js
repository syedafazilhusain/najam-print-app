const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // All colours live in src/index.css. board = big colour, letter = dark text on it, mango = highlight.
      colors: {
        page: v('page'), paper: v('paper'), ink: v('ink'), soft: v('soft'), line: v('line'),
        board: v('board'), tint: v('tint'), act: v('act'), onact: v('onact'), ok: v('ok'), bad: v('bad'),
        mango: v('pop'), letter: v('deep'), violet: v('violet'), brand: '#5B3DF5', sun: '#FFC21A', night: '#1C1548',
        c1: '#FFC266', c2: '#A5CCFF', c3: '#FFB0EA', c4: '#FFE08A', c5: '#B3EDB8', c6: '#B9A8FF',
      },
      fontFamily: { sans: ['Poppins', '"Noto Nastaliq Urdu"', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 14px 34px -14px rgb(60 44 140 / .14)', dock: '0 10px 30px -8px rgb(21 19 43 / .28)', nav: '0 18px 36px -12px rgb(21 19 43 / .55)' },
    },
  },
  plugins: [],
};
