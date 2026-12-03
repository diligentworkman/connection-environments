import { Hono } from "hono";
import { registerClientAssets } from "./client-assets.js";
import { registerDevelopmentReload } from "./development-reload.js";
import { registerExtensionRoutes } from "./extension-routes.js";
import { registerHostnameRouting } from "./hostname-routing.js";
import type { CreateAppParameters } from "./types.js";

export function createApp({
  runtimeRegistry,
  clientDirectoryPath,
  developmentReload = false,
}: CreateAppParameters) {
  const app = new Hono();
  registerHostnameRouting({ app, runtimeRegistry });
  registerExtensionRoutes({ app, runtimeRegistry });
  if (developmentReload) {
    registerDevelopmentReload({
      app,
      clientDirectoryPath,
    });
  }
  registerClientAssets({
    app,
    clientDirectoryPath,
    developmentReload,
  });

  return app;
}
