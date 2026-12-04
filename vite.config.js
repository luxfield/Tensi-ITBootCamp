import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: "client",
  plugins: [vue()],
  resolve: { alias: { "@": fileURLToPath(new URL("./client/src", import.meta.url)), "@shared": fileURLToPath(new URL("./shared", import.meta.url)) } },
  build: { outDir: "../dist", emptyOutDir: true }
});
