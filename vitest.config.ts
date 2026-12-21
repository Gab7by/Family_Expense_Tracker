import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Force an extreme local timezone (UTC+14) so any code that accidentally
// relies on the machine's timezone instead of Africa/Accra fails the tests.
process.env.TZ = "Pacific/Kiritimati";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    env: { TZ: "Pacific/Kiritimati" },
  },
});
