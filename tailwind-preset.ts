import type { Config } from "tailwindcss";

/**
 * Tailwind preset for the utilities the engine's UI primitives are written
 * against. Add it alongside a content glob for the package, since Tailwind only
 * emits classes it can see:
 *
 *   import packPlay from "@webdevmario/pack-play/tailwind-preset";
 *
 *   const config: Config = {
 *     presets: [packPlay],
 *     content: [
 *       "./pages/**\/*.{ts,tsx}",
 *       "./components/**\/*.{ts,tsx}",
 *       "./node_modules/@webdevmario/pack-play/src/**\/*.{ts,tsx}",
 *     ],
 *   };
 *
 * The colour values resolve to the CSS variables in styles.css, so a host app
 * re-skins by redefining those variables rather than by editing this preset.
 */

/**
 * Colours are declared as `rgb(var(--token) / <alpha-value>)` so Tailwind's
 * opacity modifiers work. That means the variables hold space-separated RGB
 * channels, not hex.
 */
function token(name: string) {
  return `rgb(var(${name}) / <alpha-value>)`;
}

const preset: Config = {
  content: [],
  theme: {
    extend: {
      colors: {
        bg: token("--color-bg"),
        surface: token("--color-surface"),
        "surface-raised": token("--color-surface-raised"),
        "surface-hover": token("--color-surface-hover"),
        border: token("--color-border"),

        text: token("--color-text"),
        "text-muted": token("--color-text-muted"),
        "text-subtle": token("--color-text-subtle"),

        primary: token("--color-primary"),
        cta: token("--color-cta"),
        "cta-strong": token("--color-cta-strong"),
        accent: token("--color-accent"),
        success: token("--color-success"),
        warning: token("--color-warning"),
        info: token("--color-info"),
      },
      fontFamily: {
        display: ["var(--font-display)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        micro: ["0.625rem", { lineHeight: "0.875rem" }],
        label: ["0.6875rem", { lineHeight: "1rem" }],
      },
      borderRadius: {
        card: "1rem",
        control: "0.75rem",
      },
      boxShadow: {
        card: "0 8px 30px rgb(0 0 0 / 0.3)",
        raised: "0 4px 10px rgb(0 0 0 / 0.35)",
      },
      keyframes: {
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s infinite",
      },
    },
  },
};

export default preset;
