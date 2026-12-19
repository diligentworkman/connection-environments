import {
  extensionHostEvents,
  extensionProtocol,
  extensionRpcMethods,
  extensionRpcRequestSchema,
  handshakeReadyMessageSchema,
  type ExtensionHostEvent,
  type ExtensionRpcResponse,
  type HandshakeInitMessage,
  type ThemeMode,
} from "@connection-environments/core/extension-protocol";
import type {
  NodeDefinition,
  NodeInstance,
  Point,
} from "@connection-environments/core/graph";
import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { defaultNodePlacement } from "./constants.js";
import { errorMessages } from "./messages.js";
import type {
  AttachedFrameEntry,
  AttachExtensionFrameParameters,
  CreateExtensionHostBridgeParameters,
  ExtensionHostBridge,
  HandleCreateNodeParameters,
  HandlePortMessageParameters,
  HandleRegisterNodeParameters,
  SendRpcResponseParameters,
  ToCanonicalDefinitionIdParameters,
} from "./types.js";

function toCanonicalDefinitionId({
  extensionId,
  definitionId,
}: ToCanonicalDefinitionIdParameters): string {
  const prefix = `${extensionId}:`;
  if (definitionId.startsWith(prefix)) {
    return definitionId;
  }

  return `${prefix}${definitionId}`;
}

function sendRpcResponse({
  port,
  requestId,
  result,
}: SendRpcResponseParameters): void {
  const response: ExtensionRpcResponse = result.success
    ? {
        requestId,
        success: true,
        value: result.value,
      }
    : {
        requestId,
        success: false,
        error: { message: result.error.message },
      };
  port.postMessage(response);
}

export function createExtensionHostBridge({
  graphSession,
  initialTheme = "light",
}: CreateExtensionHostBridgeParameters): ExtensionHostBridge {
  const frames = new Set<AttachedFrameEntry>();
  let currentTheme: ThemeMode = initialTheme;
  let spawnCount = 0;
  function getNextSpawnPosition(): Point {
    const step = spawnCount % defaultNodePlacement.wrapCount;
    spawnCount += 1;

    return {
      x:
        defaultNodePlacement.startX + step * defaultNodePlacement.cascadeOffset,
      y:
        defaultNodePlacement.startY + step * defaultNodePlacement.cascadeOffset,
    };
  }
  function handleRegisterNode({
    frame,
    request,
  }: HandleRegisterNodeParameters): AttemptResult<NodeDefinition> {
    const canonicalId = toCanonicalDefinitionId({
      extensionId: frame.extensionId,
      definitionId: request.payload.id,
    });
    const existingDefinition = graphSession.getDefinition(canonicalId);
    if (existingDefinition) {
      if (existingDefinition.extensionId !== frame.extensionId) {
        return attempt.error({
          message: errorMessages.definitionOwnedByAnotherExtension(canonicalId),
          cause: undefined,
        });
      }
      const unregisterResult = graphSession.unregisterDefinition(canonicalId);
      if (!unregisterResult.success) {
        return unregisterResult;
      }
    }

    return graphSession.registerDefinition({
      id: canonicalId,
      extensionId: frame.extensionId,
      label: request.payload.label,
      visual: request.payload.visual,
    });
  }
  function handleCreateNode({
    frame,
    request,
  }: HandleCreateNodeParameters): AttemptResult<NodeInstance> {
    const canonicalDefinitionId = toCanonicalDefinitionId({
      extensionId: frame.extensionId,
      definitionId: request.payload.definitionId,
    });
    const definition = graphSession.getDefinition(canonicalDefinitionId);
    if (!definition) {
      return attempt.error({
        message: errorMessages.unknownDefinition(request.payload.definitionId),
        cause: undefined,
      });
    }
    if (definition.extensionId !== frame.extensionId) {
      return attempt.error({
        message: errorMessages.definitionOwnedByAnotherExtension(
          canonicalDefinitionId,
        ),
        cause: undefined,
      });
    }
    const instance: NodeInstance = {
      id: crypto.randomUUID(),
      definitionId: canonicalDefinitionId,
      position: request.payload.position ?? getNextSpawnPosition(),
    };
    const applyAttemptResult = graphSession.apply({
      kind: "addNodes",
      nodes: [instance],
    });
    if (!applyAttemptResult.success) {
      return applyAttemptResult;
    }

    return attempt.value(instance);
  }
  function handlePortMessage({
    frame,
    port,
    event,
  }: HandlePortMessageParameters): void {
    const parsedRequest = extensionRpcRequestSchema.safeParse(event.data);
    if (!parsedRequest.success) {
      const maybeRequestId =
        typeof event.data === "object" &&
        event.data !== null &&
        "requestId" in event.data &&
        typeof event.data.requestId === "string"
          ? event.data.requestId
          : undefined;
      if (maybeRequestId) {
        sendRpcResponse({
          port,
          requestId: maybeRequestId,
          result: attempt.error({
            message: errorMessages.invalidRequest,
            cause: parsedRequest.error,
          }),
        });
      }

      return;
    }
    const request = parsedRequest.data;
    switch (request.method) {
      case extensionRpcMethods.registerNode:
        sendRpcResponse({
          port,
          requestId: request.requestId,
          result: handleRegisterNode({ frame, request }),
        });
        break;
      case extensionRpcMethods.createNode:
        sendRpcResponse({
          port,
          requestId: request.requestId,
          result: handleCreateNode({ frame, request }),
        });
        break;
      default: {
        const unsupported: never = request;

        return unsupported;
      }
    }
  }
  function closeFramePort(frame: AttachedFrameEntry): void {
    if (frame.port) {
      frame.port.close();
      frame.port = null;
    }
  }
  function handleWindowMessage(event: MessageEvent<unknown>): void {
    const parsedReady = handshakeReadyMessageSchema.safeParse(event.data);
    if (!parsedReady.success) {
      return;
    }
    for (const frame of frames) {
      const targetWindow = frame.iframe.contentWindow;
      if (
        !targetWindow ||
        event.source !== targetWindow ||
        event.origin !== frame.expectedOrigin
      ) {
        continue;
      }
      closeFramePort(frame);
      const channel = new MessageChannel();
      frame.port = channel.port1;
      channel.port1.onmessage = (portEvent) => {
        handlePortMessage({ frame, port: channel.port1, event: portEvent });
      };
      channel.port1.start();
      const initMessage: HandshakeInitMessage = {
        type: extensionProtocol.handshakeInitType,
        protocolVersion: extensionProtocol.version,
        theme: currentTheme,
      };
      targetWindow.postMessage(initMessage, frame.expectedOrigin, [
        channel.port2,
      ]);

      return;
    }
  }
  window.addEventListener("message", handleWindowMessage);

  return {
    attachFrame({
      iframe,
      extensionId,
      expectedOrigin,
    }: AttachExtensionFrameParameters) {
      const frame: AttachedFrameEntry = {
        iframe,
        extensionId,
        expectedOrigin,
        port: null,
      };
      frames.add(frame);

      return () => {
        closeFramePort(frame);
        frames.delete(frame);
      };
    },
    setTheme(theme: ThemeMode) {
      if (theme === currentTheme) {
        return;
      }
      currentTheme = theme;
      const event: ExtensionHostEvent = {
        event: extensionHostEvents.themeChanged,
        payload: { theme },
      };
      for (const frame of frames) {
        if (frame.port) {
          frame.port.postMessage(event);
        }
      }
    },
    destroy() {
      window.removeEventListener("message", handleWindowMessage);
      for (const frame of frames) {
        closeFramePort(frame);
      }
      frames.clear();
    },
  };
}
