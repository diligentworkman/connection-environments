import { basename } from "node:path";
import { defineOperation } from "@connection-environments/shared/operation";
import { runtimeHostnames } from "./constants.js";
import type {
  CreateRuntimeRegistryParameters,
  RuntimeRegistry,
} from "./types.js";

export const createRuntimeRegistry = defineOperation(
  ({
    input,
    dependencies,
  }: CreateRuntimeRegistryParameters): RuntimeRegistry => {
    const appHostname = `${runtimeHostnames.appPrefix}${dependencies.createId()}${runtimeHostnames.loopbackSuffix}`;
    const extensions = input.extensions.map((extension) => {
      const runtimeId = dependencies.createId();

      return {
        ...extension,
        runtimeId,
        hostname: `${runtimeHostnames.extensionPrefix}${runtimeId}${runtimeHostnames.loopbackSuffix}`,
        entryUrlPath: `/${encodeURIComponent(basename(extension.entryFilePath))}`,
      };
    });

    return { appHostname, extensions };
  },
);
