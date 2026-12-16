/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#e5f5f4',
          100: '#ccebea',
          200: '#a3d8d6',
          300: '#72bfbd',
          400: '#43a5a4',
          500: '#218d8c',
          600: '#0b7778',
          700: '#08686b',
          800: '#095457',
          900: '#0a4549',
        },
        surface: {
          light: '#ffffff',
          muted: '#f8fafc',
          dark: '#0f172a',
        },
      },
      fontFamily: {
        sans: [
          'DM Sans',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgb(0 0 0 / 0.06), 0 1px 2px -1px rgb(0 0 0 / 0.06)',
      },
    },
  },
  plugins: [],
};