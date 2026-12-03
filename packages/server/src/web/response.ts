import type { CreateResponseParameters } from "./types.js";

export function createResponse({
  requestMethod,
  body,
  status,
  headers,
}: CreateResponseParameters): Response {
  return new Response(requestMethod === "HEAD" ? null : body, { status, headers });
}
