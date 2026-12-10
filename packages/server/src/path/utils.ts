import { isAbsolute, relative, sep } from "node:path";
import type { IsPathWithinDirectoryParameters } from "./types.js";

export function isPathWithinDirectory({
  directoryPath,
  path,
}: IsPathWithinDirectoryParameters): boolean {
  const relativePath = relative(directoryPath, path);

  return (
    !isAbsolute(relativePath) &&
    relativePath !== ".." &&
    !relativePath.startsWith(`..${sep}`)
  );
}
