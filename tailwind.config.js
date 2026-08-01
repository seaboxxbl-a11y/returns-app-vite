/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#0f172a",
        accent: "#2563eb",
        sbx: {
          brand: "#2563eb",
          accent: "#0891b2",
          bg: "#f1f5f9",
          surface: "#ffffff",
          border: "#e2e8f0",
          muted: "#64748b",
          dark: "#020617",
        },
      },
      fontFamily: {
        sans: [
          "DM Sans",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },
      borderRadius: {
        sbx: "0.75rem",
        "sbx-lg": "1rem",
      },
      boxShadow: {
        sbx: "0 4px 16px rgb(15 23 42 / 0.06)",
        "sbx-lg": "0 12px 32px rgb(15 23 42 / 0.1)",
      },
      transitionTimingFunction: {
        sbx: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
