/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'dark-bg': '#0a0a0a',
        'dark-card': '#1a1a1a',
        'dark-border': '#2a2a2a',
        'electric-blue': '#0066ff',
        'neon-cyan': '#00ffff',
        'neon-red': '#ff0055',
        'anthracite': '#2b2b2b',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 6s ease-in-out infinite',
        'health-pulse': 'health-pulse 2s ease-in-out infinite',
      },
      keyframes: {
        'float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'health-pulse': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(0, 102, 255, 0.7)' },
          '50%': { boxShadow: '0 0 0 10px rgba(0, 102, 255, 0)' },
        }
      }
    },
  },
  plugins: [],
};
