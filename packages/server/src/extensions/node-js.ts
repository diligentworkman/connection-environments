import { readFile, realpath, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { packageManifest } from "./constants.js";
import type { ExtensionOperationDependencies } from "./types.js";

export const nodeJsExtensionDependencies: ExtensionOperationDependencies = {
  resolvePackageManifestPath: async ({ packageName, projectDirectoryPath }) => {
    const projectManifestPath = resolve(
      projectDirectoryPath,
      packageManifest.fileName,
    );
    const resolveFromProject = createRequire(projectManifestPath);

    return resolveFromProject.resolve(
      `${packageName}/${packageManifest.fileName}`,
    );
  },
  readTextFile: async (path) => await readFile(path, packageManifest.encoding),
  realPath: async (path) => await realpath(path),
  isFile: async (path) => (await stat(path)).isFile(),
};
