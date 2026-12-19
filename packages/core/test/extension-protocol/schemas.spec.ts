import { describe, expect, it } from "vitest";
import {
  extensionHostEvents,
  extensionProtocol,
  extensionRpcMethods,
} from "#src/extension-protocol/constants";
import {
  extensionHostEventSchema,
  extensionRpcRequestSchema,
  extensionRpcResponseSchema,
  handshakeInitMessageSchema,
  handshakeReadyMessageSchema,
} from "#src/extension-protocol/schemas";

describe("extensionProtocolSchemas", () => {
  it("validates handshake ready and init messages with version 1", () => {
    expect(
      handshakeReadyMessageSchema.safeParse({
        type: extensionProtocol.handshakeReadyType,
        protocolVersion: extensionProtocol.version,
      }).success,
    ).toBe(true);
    expect(
      handshakeInitMessageSchema.safeParse({
        type: extensionProtocol.handshakeInitType,
        protocolVersion: extensionProtocol.version,
        theme: "light",
      }).success,
    ).toBe(true);
  });
  it("rejects handshake messages with wrong protocol version", () => {
    expect(
      handshakeReadyMessageSchema.safeParse({
        type: extensionProtocol.handshakeReadyType,
        protocolVersion: 2,
      }).success,
    ).toBe(false);
    expect(
      handshakeInitMessageSchema.safeParse({
        type: extensionProtocol.handshakeInitType,
        protocolVersion: 99,
        theme: "light",
      }).success,
    ).toBe(false);
  });
  it("validates theme.changed host event messages", () => {
    expect(
      extensionHostEventSchema.safeParse({
        event: extensionHostEvents.themeChanged,
        payload: { theme: "light" },
      }).success,
    ).toBe(true);
    expect(
      extensionHostEventSchema.safeParse({
        event: extensionHostEvents.themeChanged,
        payload: { theme: "dark" },
      }).success,
    ).toBe(true);
    expect(
      extensionHostEventSchema.safeParse({
        event: extensionHostEvents.themeChanged,
        payload: { theme: "sepia" },
      }).success,
    ).toBe(false);
  });
  it("validates registerNode RPC requests including nested group visuals", () => {
    const result = extensionRpcRequestSchema.safeParse({
      requestId: "req-1",
      method: extensionRpcMethods.registerNode,
      payload: {
        id: "resistor",
        label: "Resistor",
        visual: {
          elements: [
            {
              kind: "group",
              x: 0,
              y: 0,
              rotation: 0,
              children: [
                {
                  kind: "graphics",
                  commands: [
                    { kind: "rect", x: 0, y: 0, width: 60, height: 24 },
                    { kind: "fill", color: 0x112233, alpha: 1 },
                  ],
                },
                {
                  kind: "text",
                  text: "1k",
                  x: 8,
                  y: 4,
                  style: { fontFamily: "sans-serif", fontSize: 12, fill: 0xffffff },
                },
              ],
            },
          ],
        },
      },
    });
    expect(result.success).toBe(true);
  });
  it("rejects registerNode RPC requests with blank ids or invalid alpha", () => {
    expect(
      extensionRpcRequestSchema.safeParse({
        requestId: "req-1",
        method: extensionRpcMethods.registerNode,
        payload: {
          id: "   ",
          label: "Resistor",
          visual: { elements: [] },
        },
      }).success,
    ).toBe(false);
    expect(
      extensionRpcRequestSchema.safeParse({
        requestId: "req-2",
        method: extensionRpcMethods.registerNode,
        payload: {
          id: "resistor",
          label: "Resistor",
          visual: {
            elements: [
              {
                kind: "graphics",
                commands: [{ kind: "fill", color: 0xffffff, alpha: 2 }],
              },
            ],
          },
        },
      }).success,
    ).toBe(false);
  });
  it("validates createNode RPC requests with and without position", () => {
    expect(
      extensionRpcRequestSchema.safeParse({
        requestId: "req-1",
        method: extensionRpcMethods.createNode,
        payload: { definitionId: "resistor" },
      }).success,
    ).toBe(true);
    expect(
      extensionRpcRequestSchema.safeParse({
        requestId: "req-2",
        method: extensionRpcMethods.createNode,
        payload: { definitionId: "resistor", position: { x: 40, y: 80 } },
      }).success,
    ).toBe(true);
  });
  it("validates success and failure RPC response envelopes", () => {
    expect(
      extensionRpcResponseSchema.safeParse({
        requestId: "req-1",
        success: true,
        value: { id: "node-1" },
      }).success,
    ).toBe(true);
    expect(
      extensionRpcResponseSchema.safeParse({
        requestId: "req-2",
        success: false,
        error: { message: "Unknown definition" },
      }).success,
    ).toBe(true);
    expect(
      extensionRpcResponseSchema.safeParse({
        requestId: "req-3",
        success: false,
        error: { message: "" },
      }).success,
    ).toBe(false);
  });
});
