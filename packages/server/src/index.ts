import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import {
  discoverExtensions,
  nodeJsExtensionDependencies,
} from "./extensions/index.js";
import { extensions as extensionInfoMessages } from "./messages/info.js";
import { createRuntimeRegistry } from "./runtime/index.js";
import { createApp, waitForClientBuild } from "./web/index.js";

const defaultServerPort = 3000;
const serverBindAddress = "127.0.0.1";
const serverProtocol = "http";
const developmentClientEntrySpecifier =
  "@connection-environments/client/development/index.html";
const productionClientEntrySpecifier =
  "@connection-environments/client/index.html";
const serverStartedMessage = (serverUrl: string) =>
  `Server is running on ${serverUrl}`;

export interface ServerOptions {
  port?: number;
  developmentReload?: boolean;
  projectDirectoryPath?: string;
}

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
        extensionInfoMessages.extensionDiscovered({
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
          ? developmentClientEntrySpecifier
          : productionClientEntrySpecifier,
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
      hostname: serverBindAddress,
      port: options.port ?? defaultServerPort,
    },
    (info) => {
      const serverUrl = `${serverProtocol}://${runtimeRegistry.appHostname}:${info.port}`;
      console.log(serverStartedMessage(serverUrl));
    },
  );
}
