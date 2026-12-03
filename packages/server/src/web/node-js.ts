import { readFile, realpath, stat } from "node:fs/promises";
import type { ExtensionAssetDependencies } from "./types.js";

export const nodeJsExtensionAssetDependencies: ExtensionAssetDependencies =
  {
    realPath: async (path) => await realpath(path),
    isFile: async (path) => (await stat(path)).isFile(),
    readFile: async (path) => await readFile(path),
  };
