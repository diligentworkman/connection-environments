import { Hono } from "hono";
import type {
  CreateHostApiParameters,
  ExtensionRegistryResponse,
} from "./types.js";

export function createHostApi({ listExtensions }: CreateHostApiParameters) {
  return new Hono().get("/api/extensions", (c) => {
    const appOrigin = new URL(c.req.url).origin;
    const extensions = listExtensions(appOrigin);
    c.header("Cache-Control", "no-store");
    c.header("Cross-Origin-Resource-Policy", "same-origin");

    return c.json({ extensions } satisfies ExtensionRegistryResponse);
  });
}
