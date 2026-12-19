import {
  extensionHostEvents,
  extensionProtocol,
  extensionRpcMethods,
  type ExtensionHostEvent,
  type ExtensionRpcRequest,
  type ExtensionRpcResponse,
} from "@connection-environments/core/extension-protocol";
import { createGraphSession } from "@connection-environments/core/graph-session";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultNodePlacement } from "#src/extension-bridge/constants";
import { createExtensionHostBridge } from "#src/extension-bridge/create-extension-host-bridge";
import { errorMessages } from "#src/extension-bridge/messages";

function createMockHostWindow() {
  const target = new EventTarget();

  return {
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchReady({
      source,
      origin,
      data = {
        type: extensionProtocol.handshakeReadyType,
        protocolVersion: extensionProtocol.version,
      },
    }: {
      source: unknown;
      origin: string;
      data?: unknown;
    }) {
      const event = new Event("message") as Event & {
        source: unknown;
        origin: string;
        data: unknown;
      };
      event.source = source;
      event.origin = origin;
      event.data = data;
      target.dispatchEvent(event);
    },
  };
}

function createMockIframe() {
  let transferredPort: MessagePort | null = null;
  let targetOrigin: string | null = null;
  const contentWindow = {
    postMessage: vi.fn(
      (
        message: unknown,
        origin: string,
        transfer: Transferable[] = [],
      ) => {
        void message;
        targetOrigin = origin;
        transferredPort = (transfer[0] as MessagePort | undefined) ?? null;
      },
    ),
  };

  return {
    iframe: { contentWindow } as unknown as HTMLIFrameElement,
    contentWindow,
    getTransferredPort: () => transferredPort,
    getTargetOrigin: () => targetOrigin,
  };
}

async function sendRpc(
  port: MessagePort,
  request: ExtensionRpcRequest,
): Promise<ExtensionRpcResponse> {
  port.start();

  return new Promise((resolve) => {
    function onMessage(event: MessageEvent<ExtensionRpcResponse>) {
      if (event.data.requestId === request.requestId) {
        port.removeEventListener("message", onMessage);
        resolve(event.data);
      }
    }
    port.addEventListener("message", onMessage);
    port.postMessage(request);
  });
}

describe("createExtensionHostBridge", () => {
  const cleanupCallbacks: Array<() => void> = [];
  afterEach(() => {
    while (cleanupCallbacks.length > 0) {
      cleanupCallbacks.pop()?.();
    }
    vi.unstubAllGlobals();
  });
  it("ignores handshake ready messages from mismatched origin or source", () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    const bridge = createExtensionHostBridge({ graphSession });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow } = createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/ext",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://evil.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: {},
      origin: "http://ext-1.localhost:3000",
    });
    expect(contentWindow.postMessage).not.toHaveBeenCalled();
  });
  it("completes handshake and transfers a MessagePort to authenticated iframe", () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    const bridge = createExtensionHostBridge({ graphSession });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow, getTransferredPort, getTargetOrigin } =
      createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/ext",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://ext-1.localhost:3000",
    });
    expect(contentWindow.postMessage).toHaveBeenCalledTimes(1);
    expect(getTargetOrigin()).toBe("http://ext-1.localhost:3000");
    const port = getTransferredPort();
    expect(port).toBeInstanceOf(MessagePort);
    cleanupCallbacks.push(() => port?.close());
  });
  it("namespaces definitions by extensionId and upserts same-extension re-registrations", async () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    const bridge = createExtensionHostBridge({ graphSession });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow, getTransferredPort } = createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/circuits",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://ext-1.localhost:3000",
    });
    const port = getTransferredPort()!;
    cleanupCallbacks.push(() => port.close());
    const firstResponse = await sendRpc(port, {
      requestId: "req-1",
      method: extensionRpcMethods.registerNode,
      payload: { id: "resistor", label: "Resistor", visual: { elements: [] } },
    });
    expect(firstResponse).toEqual({
      requestId: "req-1",
      success: true,
      value: {
        id: "@scope/circuits:resistor",
        extensionId: "@scope/circuits",
        label: "Resistor",
        visual: { elements: [] },
      },
    });
    const secondResponse = await sendRpc(port, {
      requestId: "req-2",
      method: extensionRpcMethods.registerNode,
      payload: {
        id: "resistor",
        label: "Updated Resistor",
        visual: { elements: [] },
      },
    });
    expect(secondResponse.success).toBe(true);
    expect(
      graphSession.getDefinition("@scope/circuits:resistor")?.label,
    ).toBe("Updated Resistor");
  });
  it("rejects registering a definition owned by another extension", async () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    graphSession.registerDefinition({
      id: "@scope/circuits:resistor",
      extensionId: "@scope/other",
      label: "Foreign Resistor",
      visual: { elements: [] },
    });
    const bridge = createExtensionHostBridge({ graphSession });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow, getTransferredPort } = createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/circuits",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://ext-1.localhost:3000",
    });
    const port = getTransferredPort()!;
    cleanupCallbacks.push(() => port.close());
    const response = await sendRpc(port, {
      requestId: "req-1",
      method: extensionRpcMethods.registerNode,
      payload: { id: "resistor", label: "Hijack", visual: { elements: [] } },
    });
    expect(response).toEqual({
      requestId: "req-1",
      success: false,
      error: {
        message: errorMessages.definitionOwnedByAnotherExtension(
          "@scope/circuits:resistor",
        ),
      },
    });
  });
  it("creates nodes with host-generated ids and cascaded default positions", async () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    const bridge = createExtensionHostBridge({ graphSession });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow, getTransferredPort } = createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/circuits",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://ext-1.localhost:3000",
    });
    const port = getTransferredPort()!;
    cleanupCallbacks.push(() => port.close());
    await sendRpc(port, {
      requestId: "req-reg",
      method: extensionRpcMethods.registerNode,
      payload: { id: "resistor", label: "Resistor", visual: { elements: [] } },
    });
    const firstNodeResponse = await sendRpc(port, {
      requestId: "req-1",
      method: extensionRpcMethods.createNode,
      payload: { definitionId: "resistor" },
    });
    const secondNodeResponse = await sendRpc(port, {
      requestId: "req-2",
      method: extensionRpcMethods.createNode,
      payload: { definitionId: "resistor" },
    });
    expect(firstNodeResponse.success).toBe(true);
    expect(secondNodeResponse.success).toBe(true);
    if (!firstNodeResponse.success || !secondNodeResponse.success) {
      return;
    }
    expect(graphSession.listNodes()).toEqual([
      {
        id: expect.any(String),
        definitionId: "@scope/circuits:resistor",
        position: {
          x: defaultNodePlacement.startX,
          y: defaultNodePlacement.startY,
        },
      },
      {
        id: expect.any(String),
        definitionId: "@scope/circuits:resistor",
        position: {
          x: defaultNodePlacement.startX + defaultNodePlacement.cascadeOffset,
          y: defaultNodePlacement.startY + defaultNodePlacement.cascadeOffset,
        },
      },
    ]);
  });
  it("rejects creating a node for an unknown definition", async () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    const bridge = createExtensionHostBridge({ graphSession });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow, getTransferredPort } = createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/circuits",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://ext-1.localhost:3000",
    });
    const port = getTransferredPort()!;
    cleanupCallbacks.push(() => port.close());
    const response = await sendRpc(port, {
      requestId: "req-1",
      method: extensionRpcMethods.createNode,
      payload: { definitionId: "missing" },
    });
    expect(response).toEqual({
      requestId: "req-1",
      success: false,
      error: { message: errorMessages.unknownDefinition("missing") },
    });
  });
  it("sends initial theme on handshake and broadcasts theme changes to connected frames", async () => {
    const mockWindow = createMockHostWindow();
    vi.stubGlobal("window", mockWindow);
    const graphSession = createGraphSession();
    const bridge = createExtensionHostBridge({
      graphSession,
      initialTheme: "dark",
    });
    cleanupCallbacks.push(() => bridge.destroy());
    const { iframe, contentWindow, getTransferredPort } = createMockIframe();
    bridge.attachFrame({
      iframe,
      extensionId: "@scope/circuits",
      expectedOrigin: "http://ext-1.localhost:3000",
    });
    mockWindow.dispatchReady({
      source: contentWindow,
      origin: "http://ext-1.localhost:3000",
    });
    expect(contentWindow.postMessage).toHaveBeenCalledWith(
      {
        type: extensionProtocol.handshakeInitType,
        protocolVersion: extensionProtocol.version,
        theme: "dark",
      },
      "http://ext-1.localhost:3000",
      expect.any(Array),
    );
    const port = getTransferredPort()!;
    cleanupCallbacks.push(() => port.close());
    const receivedEvents: ExtensionHostEvent[] = [];
    port.start();
    port.addEventListener("message", (event: MessageEvent<ExtensionHostEvent>) => {
      receivedEvents.push(event.data);
    });
    bridge.setTheme("dark");
    bridge.setTheme("light");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(receivedEvents).toEqual([
      {
        event: extensionHostEvents.themeChanged,
        payload: { theme: "light" },
      },
    ]);
  });
});
