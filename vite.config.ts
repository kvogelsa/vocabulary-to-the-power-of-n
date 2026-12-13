import { defineConfig } from "vite";

// Relative Pfade: die App läuft auf jeder Adresse (z. B. GitHub Pages unter /vokabel/).
export default defineConfig({ base: "./", build: { target: "es2022" } });
