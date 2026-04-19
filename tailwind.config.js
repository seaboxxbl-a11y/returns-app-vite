/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#0f172a",   // dark blue
        accent: "#2563eb",    // modern blue
      }
    },
  },
  plugins: [],
}