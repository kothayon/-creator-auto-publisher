import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/oauth/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleGoogleCallback } = await import("@/lib/oauth-callbacks.server");
        try {
          return await handleGoogleCallback(request);
        } catch {
          const target = new URL("/setup?oauth_error=connection_failed", new URL(request.url).origin);
          return Response.redirect(target, 302);
        }
      },
    },
  },
});