/** @type {import('tailwindcss').Config} */

module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      // CinéMaison : thème Velours. Le violet de Streamyfin, codé en dur dans
      // les classes, devient le bordeaux ; le noir des fonds, un bordeaux très sombre.
      colors: {
        black: "#160B10",
        purple: {
          50: "#FDF2F4",
          100: "#FBE4E8",
          200: "#F5C2CC",
          300: "#EC93A6",
          400: "#E0637F",
          500: "#C93A5C",
          600: "#A3243F",
          700: "#861B33",
          800: "#6B172A",
          900: "#4A1020",
          950: "#2B0912",
        },
      },
    },
  },
  plugins: [],
};
