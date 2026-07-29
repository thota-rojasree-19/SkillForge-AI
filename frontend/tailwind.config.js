/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: 'hsl(220, 15%, 8%)',
        accentBlue: 'hsl(225, 80%, 60%)',
        successGreen: 'hsl(145, 65%, 45%)',
        errorRed: 'hsl(5, 75%, 55%)',
      }
    },
  },
  plugins: [],
}
