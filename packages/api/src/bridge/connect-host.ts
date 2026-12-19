import {
  extensionHostEvents,
  extensionHostEventSchema,
  extensionProtocol,
  extensionRpcMethods,
  extensionRpcResponseSchema,
  handshakeInitMessageSchema,
  nodeDefinitionSchema,
  nodeInstanceSchema,
  type ExtensionRpcRequest,
  type ExtensionRpcResponse,
  type HandshakeReadyMessage,
  type ThemeMode,
} from "@connection-environments/core/extension-protocol";
import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { bridgeTimeouts } from "./constants.js";
import { errorMessages } from "./messages.js";
import type {
  ConnectHostOptions,
  CreateHostConnectionParameters,
  CreateRpcRequestParameters,
  HostConnection,
  PendingRpcRequest,
  SendRpcRequestParameters,
  ThemeChangeListener,
} from "./types.js";

function createHostConnection({
  port,
  requestTimeoutMs,
  initialTheme,
}: CreateHostConnectionParameters): HostConnection {
  const pendingRequests = new Map<string, PendingRpcRequest>();
  const themeListeners = new Set<ThemeChangeListener>();
  let currentTheme: ThemeMode = initialTheme;
  let disconnected = false;
  function failAllPending(message: string): void {
    for (const [requestId, pending] of pendingRequests) {
      clearTimeout(pending.timeoutId);
      pending.resolve({
        requestId,
        success: false,
        error: { message },
      });
    }
    pendingRequests.clear();
  }
  function handlePortMessage(event: MessageEvent<unknown>): void {
    const parsedEvent = extensionHostEventSchema.safeParse(event.data);
    if (parsedEvent.success) {
      const hostEvent = parsedEvent.data;
      if (
        hostEvent.event === extensionHostEvents.themeChanged &&
        hostEvent.payload.theme !== currentTheme
      ) {
        currentTheme = hostEvent.payload.theme;
        for (const listener of [...themeListeners]) {
          listener(currentTheme);
        }
      }

      return;
    }
    const parsedResponse = extensionRpcResponseSchema.safeParse(event.data);
    if (!parsedResponse.success) {
      return;
    }
    const response = parsedResponse.data;
    const pending = pendingRequests.get(response.requestId);
    if (!pending) {
      return;
    }
    clearTimeout(pending.timeoutId);
    pendingRequests.delete(response.requestId);
    pending.resolve(response);
  }
  port.addEventListener("message", handlePortMessage);
  port.start();
  async function sendRpcRequest<T>({
    request,
    valueSchema,
  }: SendRpcRequestParameters<T>): Promise<AttemptResult<T>> {
    if (disconnected) {
      return attempt.error({
        message: errorMessages.disconnected,
        cause: undefined,
      });
    }
    const response = await new Promise<ExtensionRpcResponse>((resolve) => {
      const timeoutId = setTimeout(() => {
        pendingRequests.delete(request.requestId);
        resolve({
          requestId: request.requestId,
          success: false,
          error: { message: errorMessages.requestTimeout(request.method) },
        });
      }, requestTimeoutMs);
      pendingRequests.set(request.requestId, { timeoutId, resolve });
      const postAttemptResult = attempt.sync(() => {
        port.postMessage(request);
      });
      if (!postAttemptResult.success) {
        clearTimeout(timeoutId);
        pendingRequests.delete(request.requestId);
        resolve({
          requestId: request.requestId,
          success: false,
          error: { message: postAttemptResult.error.message },
        });
      }
    });
    if (!response.success) {
      return attempt.error({
        message: response.error.message,
        cause: undefined,
      });
    }
    const parsedValue = valueSchema.safeParse(response.value);
    if (!parsedValue.success) {
      return attempt.error({
        message: errorMessages.invalidResponse,
        cause: parsedValue.error,
      });
    }

    return attempt.value(parsedValue.data);
  }
  function createRequest<M extends ExtensionRpcRequest["method"]>({
    method,
    payload,
  }: CreateRpcRequestParameters<M>): ExtensionRpcRequest {
    return {
      requestId: crypto.randomUUID(),
      method,
      payload,
    } as ExtensionRpcRequest;
  }

  return {
    graph: {
      registerNode: (parameters) =>
        sendRpcRequest({
          request: createRequest({
            method: extensionRpcMethods.registerNode,
            payload: parameters,
          }),
          valueSchema: nodeDefinitionSchema,
        }),
      createNode: (parameters) =>
        sendRpcRequest({
          request: createRequest({
            method: extensionRpcMethods.createNode,
            payload: parameters,
          }),
          valueSchema: nodeInstanceSchema,
        }),
    },
    theme: {
      get: () => currentTheme,
      onChange(listener) {
        if (disconnected) {
          return () => {};
        }
        themeListeners.add(listener);

        return () => {
          themeListeners.delete(listener);
        };
      },
    },
    disconnect() {
      if (disconnected) {
        return;
      }
      disconnected = true;
      themeListeners.clear();
      port.removeEventListener("message", handlePortMessage);
      port.close();
      failAllPending(errorMessages.disconnected);
    },
  };
}

export async function connectHost(
  options: ConnectHostOptions = {},
): Promise<AttemptResult<HostConnection>> {
  if (typeof window === "undefined" || window.parent === window) {
    return attempt.error({
      message: errorMessages.notInIframe,
      cause: undefined,
    });
  }
  const handshakeTimeoutMs =
    options.handshakeTimeoutMs ?? bridgeTimeouts.handshakeMs;
  const requestTimeoutMs = options.requestTimeoutMs ?? bridgeTimeouts.requestMs;

  return new Promise((resolve) => {
    let settled = false;
    function finish(result: AttemptResult<HostConnection>): void {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeoutId);
      window.removeEventListener("message", handleHandshakeMessage);
      resolve(result);
    }
    function handleHandshakeMessage(event: MessageEvent<unknown>): void {
      if (event.source !== window.parent) {
        return;
      }
      const parsedMessage = handshakeInitMessageSchema.safeParse(event.data);
      if (!parsedMessage.success) {
        return;
      }
      const port = event.ports[0];
      if (!port) {
        return;
      }
      finish(
        attempt.value(
          createHostConnection({
            port,
            requestTimeoutMs,
            initialTheme: parsedMessage.data.theme,
          }),
        ),
      );
    }
    const timeoutId = setTimeout(() => {
      finish(
        attempt.error({
          message: errorMessages.handshakeTimeout,
          cause: undefined,
        }),
      );
    }, handshakeTimeoutMs);
    window.addEventListener("message", handleHandshakeMessage);
    const readyMessage: HandshakeReadyMessage = {
      type: extensionProtocol.handshakeReadyType,
      protocolVersion: extensionProtocol.version,
    };
    window.parent.postMessage(readyMessage, "*");
  });
}
