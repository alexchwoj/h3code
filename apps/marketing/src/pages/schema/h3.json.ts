import type { APIRoute } from "astro";

import { buildH3ProjectFileJsonSchema } from "@h3tools/shared/h3ProjectFile";

export const GET: APIRoute = () =>
  new Response(`${JSON.stringify(buildH3ProjectFileJsonSchema(), null, 2)}\n`, {
    headers: { "Content-Type": "application/json" },
  });
