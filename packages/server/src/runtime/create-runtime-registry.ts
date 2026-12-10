import { basename } from "node:path";
import { defineOperation } from "@connection-environments/shared/operation";
import {
  appHostnamePrefix,
  extensionHostnamePrefix,
  loopbackHostnameSuffix,
} from "./constants.js";
import type {
  CreateRuntimeRegistryParameters,
  RuntimeRegistry,
} from "./types.js";

export const createRuntimeRegistry = defineOperation(
  ({
    input,
    dependencies,
  }: CreateRuntimeRegistryParameters): RuntimeRegistry => {
    const appHostname = `${appHostnamePrefix}${dependencies.createId()}${loopbackHostnameSuffix}`;
    const extensions = input.extensions.map((extension) => {
      const runtimeId = dependencies.createId();

      return {
        ...extension,
        runtimeId,
        hostname: `${extensionHostnamePrefix}${runtimeId}${loopbackHostnameSuffix}`,
        entryUrlPath: `/${encodeURIComponent(basename(extension.entryFilePath))}`,
      };
    });

    return { appHostname, extensions };
  },
);
