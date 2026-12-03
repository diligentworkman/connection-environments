import { isAbsolute, relative, resolve, sep } from "node:path";
import {
  attempt,
  isErrorWithCode,
} from "@connection-environments/shared/error";
import { defineOperation } from "@connection-environments/shared/operation";
import type { AttemptResult } from "@connection-environments/shared/error";
import { web } from "#src/messages/errors";
import type { ExtensionAsset, ReadExtensionAssetParameters } from "./types.js";

export const readExtensionAsset = defineOperation(
  async ({
    input,
    dependencies,
  }: ReadExtensionAssetParameters): Promise<
    AttemptResult<ExtensionAsset | undefined>
  > => {
    const pathnameDecodeAttemptResult = attempt.sync(() =>
      decodeURIComponent(input.requestPathname),
    );
    if (!pathnameDecodeAttemptResult.success) {
      return attempt.value(undefined);
    }
    const pathname = pathnameDecodeAttemptResult.value;
    if (
      !pathname.startsWith("/") ||
      pathname.startsWith("//") ||
      pathname.includes("\\") ||
      pathname.includes("\0") ||
      pathname.split("/").includes("..")
    ) {
      return attempt.value(undefined);
    }
    const assetDirectoryPath = resolve(input.assetDirectoryPath);
    const requestedFilePath =
      pathname === "/"
        ? resolve(input.entryFilePath)
        : resolve(assetDirectoryPath, pathname.slice(1));
    const requestedRelativePath = relative(
      assetDirectoryPath,
      requestedFilePath,
    );
    if (
      isAbsolute(requestedRelativePath) ||
      requestedRelativePath === ".." ||
      requestedRelativePath.startsWith(`..${sep}`)
    ) {
      return attempt.value(undefined);
    }
    const assetReadAttemptResult = await attempt<ExtensionAsset | undefined>(
      async () => {
        const canonicalFilePath =
          await dependencies.realPath(requestedFilePath);
        const canonicalRelativePath = relative(
          assetDirectoryPath,
          canonicalFilePath,
        );
        if (
          isAbsolute(canonicalRelativePath) ||
          canonicalRelativePath === ".." ||
          canonicalRelativePath.startsWith(`..${sep}`)
        ) {
          return undefined;
        }
        if (!(await dependencies.isFile(canonicalFilePath))) {
          return undefined;
        }
        const content = await dependencies.readFile(canonicalFilePath);

        return { filePath: canonicalFilePath, content };
      },
    );
    if (!assetReadAttemptResult.success) {
      if (
        isErrorWithCode({
          error: assetReadAttemptResult.error,
          code: "ENOENT",
        }) ||
        isErrorWithCode({
          error: assetReadAttemptResult.error,
          code: "ENOTDIR",
        })
      ) {
        return attempt.value(undefined);
      }

      return attempt.error({
        message: web.couldNotReadExtensionAsset(requestedFilePath),
        cause: assetReadAttemptResult.error,
      });
    }

    return assetReadAttemptResult;
  },
);
