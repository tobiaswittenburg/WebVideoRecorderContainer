import react from "@astrojs/react";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [react()],
  server: { host: "127.0.0.1" },
  vite: {
    server: {
      proxy: {
        "/api": "http://127.0.0.1:3000"
      }
    }
  }
});
