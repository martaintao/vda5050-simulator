import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, "src/dashboard"),
  build: {
    outDir: path.resolve(__dirname, "dist/dashboard"),
    emptyOutDir: false
  }
});
