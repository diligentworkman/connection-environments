import { randomUUID } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";

const reloadPluginConfig = {
  name: "connection-environments-reload",
  eventPath: "/__dev/reload",
  eventName: "reload",
  revisionFileName: ".reload-revision",
  temporaryFileExtension: ".tmp",
} as const;

export function reloadPlugin(): Plugin {
  let revision = "";
  let outputDirectoryPath = "";

  return {
    name: reloadPluginConfig.name,
    configResolved(config) {
      outputDirectoryPath = resolve(config.root, config.build.outDir);
    },
    buildStart() {
      revision = randomUUID();
    },
    transformIndexHtml() {
      return [
        {
          tag: "script",
          injectTo: "body",
          children: `const events = new EventSource('${reloadPluginConfig.eventPath}?revision=${revision}');
events.addEventListener('${reloadPluginConfig.eventName}', () => {
  events.close();
  location.reload();
});`,
        },
      ];
    },
    writeBundle: {
      order: "post",
      sequential: true,
      async handler() {
        const markerPath = resolve(
          outputDirectoryPath,
          reloadPluginConfig.revisionFileName,
        );
        const temporaryPath = `${markerPath}.${revision}${reloadPluginConfig.temporaryFileExtension}`;
        try {
          await writeFile(temporaryPath, revision);
          await rename(temporaryPath, markerPath);
        } finally {
          await rm(temporaryPath, { force: true });
        }
      },
    },
  };
}
