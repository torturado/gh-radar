import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/cli/index.ts"],
  format: ["esm"],
  target: "node20",
  platform: "node",
  outDir: "dist/cli",
  clean: true,
  splitting: false,
  external: ["better-sqlite3"]
});
