import { randomUUID } from "node:crypto";
import { rename, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Plugin } from "vite";

const reloadPluginName = "connection-environments-reload";
const reloadEventPath = "/__dev/reload";
const reloadEventName = "reload";
const reloadRevisionFileName = ".reload-revision";
const temporaryFileExtension = ".tmp";

export function reloadPlugin(): Plugin {
  let revision = "";
  let outputDirectoryPath = "";

  return {
    name: reloadPluginName,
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
          children: `const events = new EventSource('${reloadEventPath}?revision=${revision}');
events.addEventListener('${reloadEventName}', () => {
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
        const markerPath = resolve(outputDirectoryPath, reloadRevisionFileName);
        const temporaryPath = `${markerPath}.${revision}${temporaryFileExtension}`;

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
