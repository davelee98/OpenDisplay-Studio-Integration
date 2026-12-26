import { defineConfig } from "vite";

// Build index.html and its mock Home Assistant instead of the panel library.
export default defineConfig({
  // Missing files such as the optional icon font should return 404, never index.html.
  appType: "mpa",
  build: {
    outDir: "dist-e2e",
    sourcemap: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
  },
});
