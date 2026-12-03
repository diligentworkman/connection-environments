import { createHostApi } from "@connection-environments/shared/host-protocol";
import type { RegisterExtensionRoutesParameters } from "./types.js";

export function registerExtensionRoutes({
  app,
  runtimeRegistry,
}: RegisterExtensionRoutesParameters) {
  const hostApi = createHostApi({
    listExtensions: (appOrigin) =>
      runtimeRegistry.extensions.map((runtimeExtension) => {
        const entryUrl = new URL(runtimeExtension.entryUrlPath, appOrigin);
        entryUrl.hostname = runtimeExtension.hostname;

        return {
          packageName: runtimeExtension.packageName,
          packageVersion: runtimeExtension.packageVersion,
          runtimeId: runtimeExtension.runtimeId,
          entryUrl: entryUrl.href,
        };
      }),
  });
  app.route("/", hostApi);
  app.all("/api", (c) => c.notFound());
  app.all("/api/*", (c) => c.notFound());
}
