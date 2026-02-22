/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/popup/**/*.{tsx,ts,html}",
    "./src/onboarding/**/*.{tsx,ts,html}",
  ],
  theme: {
    extend: {
      colors: {
        // note.com ブランドカラーに近い配色
        "note-green": "#2cb696",
        "note-bg": "#f7f7f7",
        "note-text": "#333333",
        "note-border": "#e0e0e0",
        "note-muted": "#999999",
        "note-danger": "#e74c3c",
      },
      fontSize: {
        "2xs": "0.625rem",
      },
    },
  },
  plugins: [],
};
