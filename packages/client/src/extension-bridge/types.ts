import type {
  ExtensionRpcRequest,
  extensionRpcMethods,
  ThemeMode,
} from "@connection-environments/core/extension-protocol";
import type { GraphSession } from "@connection-environments/core/graph-session";
import type { AttemptResult } from "@connection-environments/shared/error";

export type CreateExtensionHostBridgeParameters = {
  graphSession: GraphSession;
  initialTheme?: ThemeMode;
};

export type AttachExtensionFrameParameters = {
  iframe: HTMLIFrameElement;
  extensionId: string;
  expectedOrigin: string;
};

export type ToCanonicalDefinitionIdParameters = {
  extensionId: string;
  definitionId: string;
};

export type AttachedFrameEntry = {
  iframe: HTMLIFrameElement;
  extensionId: string;
  expectedOrigin: string;
  port: MessagePort | null;
};

export type SendRpcResponseParameters = {
  port: MessagePort;
  requestId: string;
  result: AttemptResult<unknown>;
};

export type HandleRegisterNodeParameters = {
  frame: AttachedFrameEntry;
  request: Extract<
    ExtensionRpcRequest,
    { method: typeof extensionRpcMethods.registerNode }
  >;
};

export type HandleCreateNodeParameters = {
  frame: AttachedFrameEntry;
  request: Extract<
    ExtensionRpcRequest,
    { method: typeof extensionRpcMethods.createNode }
  >;
};

export type HandlePortMessageParameters = {
  frame: AttachedFrameEntry;
  port: MessagePort;
  event: MessageEvent<unknown>;
};

export type ExtensionHostBridge = {
  attachFrame: (parameters: AttachExtensionFrameParameters) => () => void;
  setTheme: (theme: ThemeMode) => void;
  destroy: () => void;
};
