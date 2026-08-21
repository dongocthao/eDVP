import type { Config } from "tailwindcss";

// NOTE: Mọi giá trị bên dưới được lấy NGUYÊN VĂN từ DesignTokens.json
// (single source of truth) — không tự suy đoán hay làm tròn.
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ocean: {
          900: "#003c52",
          800: "#004f6b",
          700: "#006994",
          600: "#0080ad",
          500: "#00a0c6",
          100: "#e3f3f8",
        },
        accentCyan: "#00b8d9",
        success: { DEFAULT: "#1e8e5a", bg: "#e5f6ee" },
        warning: { DEFAULT: "#c77c00", bg: "#fff4e0" },
        danger: { DEFAULT: "#d13438", bg: "#fde8e8" },
        info: { DEFAULT: "#2563eb", bg: "#e8f0fe" },
        neutral: { DEFAULT: "#5b6b79", bg: "#eef1f3" },
        purple: { DEFAULT: "#7c3aed", bg: "#f3ecff" },
        bg: {
          canvas: "#eef2f5",
          panel: "#ffffff",
          strip: "#f6f8fa",
        },
        border: {
          base: "#d7dde3",
          strong: "#c1c9d1",
        },
        text: {
          main: "#1f2d3a",
          sub: "#5b6b79",
        },
        // aliases used by shadcn/ui primitives (map onto the same palette)
        background: "#eef2f5",
        foreground: "#1f2d3a",
        input: "#d7dde3",
        ring: "#0080ad",
        primary: {
          DEFAULT: "#006994",
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: "#eef1f3",
          foreground: "#1f2d3a",
        },
        destructive: {
          DEFAULT: "#d13438",
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "#f6f8fa",
          foreground: "#5b6b79",
        },
        accent: {
          DEFAULT: "#e3f3f8",
          foreground: "#004f6b",
        },
        popover: {
          DEFAULT: "#ffffff",
          foreground: "#1f2d3a",
        },
        card: {
          DEFAULT: "#ffffff",
          foreground: "#1f2d3a",
        },
      },
      fontFamily: {
        sans: ["'Segoe UI'", "Tahoma", "Arial", "sans-serif"],
      },
      fontSize: {
        xs: "10px",
        sm: "11px",
        base: "12px",
        md: "12.5px",
        lg: "13px",
        xl: "14.5px",
        "2xl": "16px",
        "3xl": "19px",
        "4xl": "22px",
      },
      fontWeight: {
        regular: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
        extrabold: "800",
      },
      spacing: {
        "0": "0px",
        "1": "4px",
        "2": "6px",
        "3": "8px",
        "4": "10px",
        "5": "12px",
        "6": "14px",
        "7": "16px",
        "8": "18px",
        "9": "20px",
        "10": "24px",
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
        lg: "8px",
        xl: "10px",
        pill: "9999px",
      },
      boxShadow: {
        sm: "0 1px 3px rgba(0,0,0,.08)",
        md: "0 4px 14px rgba(0,105,148,.18)",
        lg: "0 20px 50px rgba(0,0,0,.35)",
        xl: "0 30px 70px rgba(0,20,30,.45)",
      },
      width: {
        sidebar: "270px",
        "stats-panel": "230px",
        "detail-panel": "340px",
      },
      height: {
        topbar: "52px",
        ribbon: "58px",
      },
      maxWidth: {
        "modal-sm": "420px",
        "modal-md": "640px",
        "modal-lg": "800px",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
