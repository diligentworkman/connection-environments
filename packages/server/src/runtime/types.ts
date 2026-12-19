import type { ResolvedExtension } from "#src/extensions/index";

export type RuntimeExtension = ResolvedExtension & {
  runtimeId: string;
  hostname: string;
  entryUrlPath: string;
};

export type RuntimeRegistry = {
  appHostname: string;
  extensions: Array<RuntimeExtension>;
};

export type CreateRuntimeRegistryParameters = {
  input: {
    extensions: Array<ResolvedExtension>;
    developmentMode?: boolean;
  };
  dependencies: {
    createId(): string;
  };
};
