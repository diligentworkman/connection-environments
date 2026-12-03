import { serveStatic } from "@hono/node-server/serve-static";
import type { RegisterClientAssetsParameters } from "./types.js";

export function registerClientAssets({
  app,
  clientDirectoryPath,
  developmentReload,
}: RegisterClientAssetsParameters) {
  app.get(
    "*",
    serveStatic({
      root: clientDirectoryPath,
      onFound: (_path, c) => {
        if (developmentReload) {
          c.header("Cache-Control", "no-store");
        }
      },
    }),
  );
}
