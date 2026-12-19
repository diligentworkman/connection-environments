import type {
  ExtensionRpcRequest,
  ExtensionRpcResponse,
  ThemeMode,
} from "@connection-environments/core/extension-protocol";
import type {
  NodeDefinition,
  NodeInstance,
  NodeVisual,
  Point,
} from "@connection-environments/core/graph";
import type { AttemptResult } from "@connection-environments/shared/error";
import type { z } from "zod";

export type ConnectHostOptions = {
  handshakeTimeoutMs?: number;
  requestTimeoutMs?: number;
};

export type RegisterNodeParameters = {
  id: string;
  label: string;
  visual: NodeVisual;
};

export type CreateNodeParameters = {
  definitionId: string;
  position?: Point;
};

export type HostGraphApi = {
  registerNode: (
    parameters: RegisterNodeParameters,
  ) => Promise<AttemptResult<NodeDefinition>>;
  createNode: (
    parameters: CreateNodeParameters,
  ) => Promise<AttemptResult<NodeInstance>>;
};

export type ThemeChangeListener = (theme: ThemeMode) => void;

export type HostThemeApi = {
  get: () => ThemeMode;
  onChange: (listener: ThemeChangeListener) => () => void;
};

export type HostConnection = {
  graph: HostGraphApi;
  theme: HostThemeApi;
  disconnect: () => void;
};

export type PendingRpcRequest = {
  timeoutId: ReturnType<typeof setTimeout>;
  resolve: (response: ExtensionRpcResponse) => void;
};

export type CreateHostConnectionParameters = {
  port: MessagePort;
  requestTimeoutMs: number;
  initialTheme: ThemeMode;
};

export type CreateRpcRequestParameters<
  M extends ExtensionRpcRequest["method"],
> = {
  method: M;
  payload: Extract<ExtensionRpcRequest, { method: M }>["payload"];
};

export type SendRpcRequestParameters<T> = {
  request: ExtensionRpcRequest;
  valueSchema: z.ZodType<T>;
};
