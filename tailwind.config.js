/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0F1115', 900: '#0B0D10', 800: '#0F1115', 700: '#181B20', 600: '#1F2329', 500: '#2A2F37', 400: '#3A404A' },
        gold: { DEFAULT: '#D4AF37', 50: '#FBF6E6', 100: '#F4E7B8', 300: '#E6C865', 400: '#DDBB4B', 500: '#D4AF37', 600: '#B8922A', 700: '#8F7020' },
        muted: '#9AA1AC',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: { gold: '0 0 0 1px rgba(212,175,55,.35), 0 10px 30px -10px rgba(212,175,55,.35)' },
      keyframes: { shimmer: { '100%': { transform: 'translateX(100%)' } } },
      animation: { shimmer: 'shimmer 1.6s infinite' },
    },
  },
  plugins: [],
};
