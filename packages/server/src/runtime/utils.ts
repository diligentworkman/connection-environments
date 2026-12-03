import { basename } from "node:path";
import { defineOperation } from "@connection-environments/shared/operation";
import type {
  CreateRuntimeRegistryParameters,
  RuntimeRegistry,
} from "./types.js";

export const createRuntimeRegistry = defineOperation(
  ({
    input,
    dependencies,
  }: CreateRuntimeRegistryParameters): RuntimeRegistry => {
    const appHostname = `app-${dependencies.createId()}.localhost`;
    const extensions = input.extensions.map((extension) => {
      const runtimeId = dependencies.createId();

      return {
        ...extension,
        runtimeId,
        hostname: `ext-${runtimeId}.localhost`,
        entryUrlPath: `/${encodeURIComponent(basename(extension.entryFilePath))}`,
      };
    });

    return { appHostname, extensions };
  },
);
