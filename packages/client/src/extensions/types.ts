import type { ExtensionDescriptor } from "@connection-environments/shared/host-protocol";
import type { PanelBox } from "#src/ui/types";
export type { ExtensionDescriptor } from "@connection-environments/shared/host-protocol";

export type ExtensionRegistryLoadReport = {
  extensions: Array<ExtensionDescriptor>;
  failures: Array<{ entryIndex: number; error: Error }>;
};

export type LoadExtensionRegistryParameters = {
  input: {
    appOrigin: string;
    signal?: AbortSignal;
  };
  dependencies: {
    fetch?: typeof fetch;
  };
};

export type ExtensionPickerTab = {
  id: string;
  kind: "picker";
};

export type ExtensionFrameTab = {
  id: string;
  kind: "extension";
  runtimeId: string;
  packageName: string;
  packageVersion: string;
  entryUrl: string;
};

export type ExtensionTab = ExtensionPickerTab | ExtensionFrameTab;

export type ExtensionWindow = {
  id: string;
  box: PanelBox;
  tabs: Array<ExtensionTab>;
  activeTabId: string;
};
