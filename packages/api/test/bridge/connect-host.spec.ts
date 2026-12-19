import {
  extensionHostEvents,
  extensionProtocol,
  extensionRpcMethods,
  type ExtensionRpcRequest,
  type ExtensionRpcResponse,
} from "@connection-environments/core/extension-protocol";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectHost } from "#src/bridge/connect-host";
import { errorMessages } from "#src/bridge/messages";

function createMockIframeWindow(
  onPostMessage?: (message: unknown, targetOrigin: string) => void,
) {
  const target = new EventTarget();
  const parent = {
    postMessage: vi.fn((message: unknown, targetOrigin: string) => {
      onPostMessage?.(message, targetOrigin);
    }),
  };

  return {
    parent,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    dispatchMessage(event: {
      source: unknown;
      data: unknown;
      ports?: MessagePort[];
    }) {
      const messageEvent = new Event("message") as Event & {
        source: unknown;
        data: unknown;
        ports: MessagePort[];
      };
      messageEvent.source = event.source;
      messageEvent.data = event.data;
      messageEvent.ports = event.ports ?? [];
      target.dispatchEvent(messageEvent);
    },
  };
}

describe("connectHost", () => {
  const openPorts: MessagePort[] = [];
  afterEach(() => {
    while (openPorts.length > 0) {
      openPorts.pop()?.close();
    }
    vi.unstubAllGlobals();
  });
  it("fails immediately when not running inside an iframe", async () => {
    const standaloneWindow = {} as Record<string, unknown>;
    standaloneWindow.parent = standaloneWindow;
    vi.stubGlobal("window", standaloneWindow);
    const result = await connectHost();
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(errorMessages.notInIframe);
  });
  it("fails with timeout when host never replies to handshake", async () => {
    const mockWindow = createMockIframeWindow();
    vi.stubGlobal("window", mockWindow);
    const result = await connectHost({ handshakeTimeoutMs: 20 });
    expect(mockWindow.parent.postMessage).toHaveBeenCalledWith(
      {
        type: extensionProtocol.handshakeReadyType,
        protocolVersion: extensionProtocol.version,
      },
      "*",
    );
    expect(result.success).toBe(false);
    expect(result.error?.message).toBe(errorMessages.handshakeTimeout);
  });
  it("completes handshake and returns registered node definition", async () => {
    const channel = new MessageChannel();
    openPorts.push(channel.port1, channel.port2);
    channel.port1.start();
    channel.port1.addEventListener(
      "message",
      (event: MessageEvent<ExtensionRpcRequest>) => {
        if (event.data.method === extensionRpcMethods.registerNode) {
          const response: ExtensionRpcResponse = {
            requestId: event.data.requestId,
            success: true,
            value: {
              id: "ext:resistor",
              extensionId: "ext",
              label: event.data.payload.label,
              visual: event.data.payload.visual,
            },
          };
          channel.port1.postMessage(response);
        }
      },
    );
    const mockWindow = createMockIframeWindow(() => {
      mockWindow.dispatchMessage({
        source: mockWindow.parent,
        data: {
          type: extensionProtocol.handshakeInitType,
          protocolVersion: extensionProtocol.version,
          theme: "light",
        },
        ports: [channel.port2],
      });
    });
    vi.stubGlobal("window", mockWindow);
    const connectResult = await connectHost();
    expect(connectResult.success).toBe(true);
    if (!connectResult.success) {
      return;
    }
    const registerResult = await connectResult.value.graph.registerNode({
      id: "resistor",
      label: "Resistor",
      visual: { elements: [] },
    });
    expect(registerResult).toEqual({
      success: true,
      value: {
        id: "ext:resistor",
        extensionId: "ext",
        label: "Resistor",
        visual: { elements: [] },
      },
      error: undefined,
    });
    connectResult.value.disconnect();
  });
  it("creates a node and propagates host error responses", async () => {
    const channel = new MessageChannel();
    openPorts.push(channel.port1, channel.port2);
    channel.port1.start();
    channel.port1.addEventListener(
      "message",
      (event: MessageEvent<ExtensionRpcRequest>) => {
        const request = event.data;
        if (request.method !== extensionRpcMethods.createNode) {
          return;
        }
        const response: ExtensionRpcResponse =
          request.payload.definitionId === "missing"
            ? {
                requestId: request.requestId,
                success: false,
                error: { message: 'Unknown node definition "missing"' },
              }
            : {
                requestId: request.requestId,
                success: true,
                value: {
                  id: "node-1",
                  definitionId: "ext:resistor",
                  position: request.payload.position ?? { x: 0, y: 0 },
                },
              };
        channel.port1.postMessage(response);
      },
    );
    const mockWindow = createMockIframeWindow(() => {
      mockWindow.dispatchMessage({
        source: mockWindow.parent,
        data: {
          type: extensionProtocol.handshakeInitType,
          protocolVersion: extensionProtocol.version,
          theme: "light",
        },
        ports: [channel.port2],
      });
    });
    vi.stubGlobal("window", mockWindow);
    const connectResult = await connectHost();
    expect(connectResult.success).toBe(true);
    if (!connectResult.success) {
      return;
    }
    const createResult = await connectResult.value.graph.createNode({
      definitionId: "resistor",
      position: { x: 40, y: 60 },
    });
    expect(createResult).toEqual({
      success: true,
      value: {
        id: "node-1",
        definitionId: "ext:resistor",
        position: { x: 40, y: 60 },
      },
      error: undefined,
    });
    const errorResult = await connectResult.value.graph.createNode({
      definitionId: "missing",
    });
    expect(errorResult.success).toBe(false);
    expect(errorResult.error?.message).toBe('Unknown node definition "missing"');
    connectResult.value.disconnect();
  });
  it("fails in-flight and subsequent requests after disconnect", async () => {
    const channel = new MessageChannel();
    openPorts.push(channel.port1, channel.port2);
    const mockWindow = createMockIframeWindow(() => {
      mockWindow.dispatchMessage({
        source: mockWindow.parent,
        data: {
          type: extensionProtocol.handshakeInitType,
          protocolVersion: extensionProtocol.version,
          theme: "light",
        },
        ports: [channel.port2],
      });
    });
    vi.stubGlobal("window", mockWindow);
    const connectResult = await connectHost({ requestTimeoutMs: 5000 });
    expect(connectResult.success).toBe(true);
    if (!connectResult.success) {
      return;
    }
    const pendingCreate = connectResult.value.graph.createNode({
      definitionId: "resistor",
    });
    connectResult.value.disconnect();
    const inFlightResult = await pendingCreate;
    expect(inFlightResult.success).toBe(false);
    expect(inFlightResult.error?.message).toBe(errorMessages.disconnected);
    const afterDisconnectResult = await connectResult.value.graph.createNode({
      definitionId: "resistor",
    });
    expect(afterDisconnectResult.success).toBe(false);
    expect(afterDisconnectResult.error?.message).toBe(
      errorMessages.disconnected,
    );
  });
  it("tracks initial theme and notifies listeners until unsubscribed or disconnected", async () => {
    const channel = new MessageChannel();
    openPorts.push(channel.port1, channel.port2);
    const mockWindow = createMockIframeWindow(() => {
      mockWindow.dispatchMessage({
        source: mockWindow.parent,
        data: {
          type: extensionProtocol.handshakeInitType,
          protocolVersion: extensionProtocol.version,
          theme: "dark",
        },
        ports: [channel.port2],
      });
    });
    vi.stubGlobal("window", mockWindow);
    const connectResult = await connectHost();
    expect(connectResult.success).toBe(true);
    if (!connectResult.success) {
      return;
    }
    const connection = connectResult.value;
    expect(connection.theme.get()).toBe("dark");
    const listener = vi.fn();
    const unsubscribe = connection.theme.onChange(listener);
    channel.port1.postMessage({
      event: extensionHostEvents.themeChanged,
      payload: { theme: "dark" },
    });
    channel.port1.postMessage({
      event: extensionHostEvents.themeChanged,
      payload: { theme: "light" },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(connection.theme.get()).toBe("light");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith("light");
    unsubscribe();
    channel.port1.postMessage({
      event: extensionHostEvents.themeChanged,
      payload: { theme: "dark" },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(connection.theme.get()).toBe("dark");
    expect(listener).toHaveBeenCalledTimes(1);
    const disconnectedListener = vi.fn();
    connection.theme.onChange(disconnectedListener);
    connection.disconnect();
    channel.port1.postMessage({
      event: extensionHostEvents.themeChanged,
      payload: { theme: "light" },
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(disconnectedListener).not.toHaveBeenCalled();
  });
});
