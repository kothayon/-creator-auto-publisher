// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { workflowsPlugin } from "@lovable.dev/workflows-sdk/vite";

export default defineConfig({
  vite: {
    base: "/-creator-auto-publisher/",
    plugins: [workflowsPlugin()],
  },
  tanstackStart: {
    server: { entry: "server" },
    prerender: {
      enabled: true,
      crawlLinks: true,
      failOnError: true,
    },
  },
});