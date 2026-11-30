import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./lib/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cobalt: {
          50: "var(--tint)", 100: "var(--tint)", 200: "var(--line)", 300: "var(--bronze)",
          400: "var(--bronze)", 500: "var(--accent)", 600: "var(--link)", 700: "var(--link)", 800: "var(--ink)",
        },
        gray: {
          50: "var(--paper)", 100: "var(--tint)", 200: "var(--line)", 300: "var(--edge)",
          400: "var(--muted)", 500: "var(--muted)", 600: "var(--muted)", 700: "var(--ink)", 800: "var(--ink)", 900: "var(--ink)",
        },
        risk: { high: "#DC2626", mid: "#D97706", low: "#16A34A" },
      },
      fontFamily: {
        sans: ["Golos Text", "system-ui", "sans-serif"],
        serif: ["Instrument Serif", "Georgia", "Times New Roman", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
