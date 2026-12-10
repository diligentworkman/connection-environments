import { createExtensionAssetResponse } from "./extension-asset-response.js";
import { nodeJsExtensionAssetDependencies } from "./node-js.js";
import type { RegisterHostnameRoutingParameters } from "./types.js";

export function registerHostnameRouting({
  app,
  runtimeRegistry,
}: RegisterHostnameRoutingParameters) {
  app.use("*", async (c, next) => {
    const requestHostname = new URL(c.req.url).hostname;
    if (requestHostname === runtimeRegistry.appHostname) {
      await next();

      return;
    }
    const runtimeExtension = runtimeRegistry.extensions.find(
      (extension) => extension.hostname === requestHostname,
    );
    if (!runtimeExtension) {
      return c.notFound();
    }

    return await createExtensionAssetResponse({
      input: {
        request: c.req.raw,
        runtimeExtension,
        appHostname: runtimeRegistry.appHostname,
      },
      dependencies: {
        ...nodeJsExtensionAssetDependencies,
        logError: console.error,
      },
    });
  });
}
