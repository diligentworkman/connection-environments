import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { clientEntrySpecifiers, serverDefaults } from "./constants.js";
import {
  discoverExtensions,
  nodeJsExtensionDependencies,
} from "./extensions/index.js";
import { infoMessages } from "./messages.js";
import { createRuntimeRegistry } from "./runtime/index.js";
import type { ServerOptions } from "./types.js";
import { createApp, waitForClientBuild } from "./web/index.js";

export type { ServerOptions } from "./types.js";

export async function startServer(options: ServerOptions = {}) {
  const extensionDiscoveryAttemptResult = await discoverExtensions({
    input: {
      projectDirectoryPath: options.projectDirectoryPath ?? process.cwd(),
    },
    dependencies: nodeJsExtensionDependencies,
  });
  if (!extensionDiscoveryAttemptResult.success) {
    console.error(extensionDiscoveryAttemptResult.error);
  } else {
    for (const failure of extensionDiscoveryAttemptResult.value.failures) {
      console.error(failure.error);
    }
    for (const extension of extensionDiscoveryAttemptResult.value.extensions) {
      console.info(
        infoMessages.extensionDiscovered({
          packageName: extension.packageName,
          packageVersion: extension.packageVersion,
        }),
      );
    }
  }
  const clientDirectoryPath = fileURLToPath(
    new URL(
      ".",
      import.meta.resolve(
        options.developmentReload
          ? clientEntrySpecifiers.development
          : clientEntrySpecifiers.production,
      ),
    ),
  );
  if (options.developmentReload) {
    const clientBuildWaitAttemptResult =
      await waitForClientBuild(clientDirectoryPath);
    if (!clientBuildWaitAttemptResult.success) {
      throw clientBuildWaitAttemptResult.error;
    }
  }
  const runtimeRegistry = createRuntimeRegistry({
    input: {
      extensions: extensionDiscoveryAttemptResult.success
        ? extensionDiscoveryAttemptResult.value.extensions
        : [],
      developmentMode: options.developmentReload ?? false,
    },
    dependencies: { createId: randomUUID },
  });
  const app = createApp({
    runtimeRegistry,
    clientDirectoryPath,
    developmentReload: options.developmentReload ?? false,
  });

  return serve(
    {
      fetch: app.fetch,
      hostname: serverDefaults.bindAddress,
      port: options.port ?? serverDefaults.port,
    },
    (info) => {
      const serverUrl = `${serverDefaults.protocol}://${runtimeRegistry.appHostname}:${info.port}`;
      console.info(infoMessages.started(serverUrl));
    },
  );
}
