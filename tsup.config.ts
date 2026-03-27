import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/main.ts"],
  format: ["cjs"],
  target: "node18",
  clean: true,
  dts: false,
  sourcemap: true,
  minify: false,
  splitting: false,
});
