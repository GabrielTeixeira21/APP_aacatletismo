/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        aac: {
          dark: '#0B0B0B',
          card: '#141414',
          border: '#242424',
          accent: '#3B82F6',
          muted: '#8E8E93'
        }
      }
    },
  },
  plugins: [],
}