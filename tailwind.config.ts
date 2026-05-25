import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Background layers
        surface: {
          950: "#060711",
          900: "#0c0f1d",
          800: "#111527",
          700: "#181d33",
          600: "#1e2340",
          50: "#1a1f36",
          300: "#252c48",
        },
        // Primary accent — violet (GEO brand)
        geo: {
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
          700: "#6d28d9",
        },
        // Pillar accent colors
        entity: {
          400: "#34d399",   // teal-green — Entity
          500: "#10b981",
          600: "#059669",
        },
        trust: {
          400: "#fbbf24",   // amber — Trust
          500: "#f59e0b",
          600: "#d97706",
        },
        content: {
          400: "#38bdf8",   // sky blue — GEO Content
          500: "#0ea5e9",
          600: "#0284c7",
        },
        quality: {
          400: "#f472b6",   // pink — CORE-EEAT Quality
          500: "#ec4899",
          600: "#db2777",
        },
      },
      backgroundImage: {
        "geo-gradient": "linear-gradient(135deg, #7c3aed 0%, #0ea5e9 100%)",
      },
      animation: {
        "spin-slow": "spin 3s linear infinite",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
};
export default config;
