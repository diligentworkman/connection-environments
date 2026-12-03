import { readFile, realpath, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { ExtensionOperationDependencies } from "./types.js";

export const nodeJsExtensionDependencies: ExtensionOperationDependencies = {
  resolvePackageManifestPath: async ({ packageName, projectDirectoryPath }) => {
    const projectManifestPath = resolve(projectDirectoryPath, "package.json");
    const resolveFromProject = createRequire(projectManifestPath);

    return resolveFromProject.resolve(`${packageName}/package.json`);
  },
  readTextFile: async (path) => await readFile(path, "utf8"),
  realPath: async (path) => await realpath(path),
  isFile: async (path) => (await stat(path)).isFile(),
};
