import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { z } from "zod";

export const publicationWorkflow = createWorkflow({
  id: "publication",
  version: "v1",
  description: "Validates one owner-requested publication job before provider execution is configured.",
  input: z.object({ jobId: z.string().uuid() }),
  output: z.object({ published: z.boolean() }),
}).handler(async (ctx) => {
  await ctx.step("check-provider-configuration", () => {
    throw new Error("Provider publishing is not configured. No upload was attempted.");
  }, {
    retry: { maxAttempts: 1 },
    meta: {
      title: "Check provider configuration",
      description: "Stops before any provider request because live publishing credentials and execution checks are not configured.",
    },
  });
  return { published: false };
});