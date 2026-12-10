import { readFile, realpath, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { manifestEncoding, packageManifestFileName } from "./constants.js";
import type { ExtensionOperationDependencies } from "./types.js";

export const nodeJsExtensionDependencies: ExtensionOperationDependencies = {
  resolvePackageManifestPath: async ({ packageName, projectDirectoryPath }) => {
    const projectManifestPath = resolve(
      projectDirectoryPath,
      packageManifestFileName,
    );
    const resolveFromProject = createRequire(projectManifestPath);

    return resolveFromProject.resolve(
      `${packageName}/${packageManifestFileName}`,
    );
  },
  readTextFile: async (path) => await readFile(path, manifestEncoding),
  realPath: async (path) => await realpath(path),
  isFile: async (path) => (await stat(path)).isFile(),
};
