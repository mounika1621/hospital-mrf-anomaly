/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        mg: {
          navy: '#0B1220',
          surface: '#111C2E',
          borderDark: '#1E293B',
          teal: '#14B8A6',
          emerald: '#10B981',
          amber: '#F59E0B',
          red: '#EF4444',
          muted: '#94A3B8',
        },
        navy: {
          900: '#0B1220',
          800: '#111C2E',
          700: '#18263E',
          600: '#1E3252',
        },
      },
    },
  },
  plugins: [],
}
