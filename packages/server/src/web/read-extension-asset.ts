import { resolve } from "node:path";
import {
  attempt,
  isErrorWithCode,
} from "@connection-environments/shared/error";
import { defineOperation } from "@connection-environments/shared/operation";
import type { AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import { isPathWithinDirectory } from "#src/path/index";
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
    if (
      !isPathWithinDirectory({
        directoryPath: assetDirectoryPath,
        path: requestedFilePath,
      })
    ) {
      return attempt.value(undefined);
    }
    const assetReadAttemptResult = await attempt<ExtensionAsset | undefined>(
      async () => {
        const canonicalFilePath =
          await dependencies.realPath(requestedFilePath);
        if (
          !isPathWithinDirectory({
            directoryPath: assetDirectoryPath,
            path: canonicalFilePath,
          })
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
        message: errorMessages.web.couldNotReadExtensionAsset(requestedFilePath),
        cause: assetReadAttemptResult.error,
      });
    }

    return assetReadAttemptResult;
  },
);
