import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "#src": decodeURIComponent(new URL("./src", import.meta.url).pathname),
    },
  },
});
