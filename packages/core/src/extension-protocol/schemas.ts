import { z } from "zod";
import type {
  GraphicsCommand,
  NodeDefinition,
  NodeInstance,
  NodeVisual,
  Point,
  TextStyle,
  VisualElement,
} from "#src/graph/index";
import {
  extensionHostEvents,
  extensionProtocol,
  extensionRpcMethods,
} from "./constants.js";

export const pointSchema = z.object({
  x: z.number(),
  y: z.number(),
}) satisfies z.ZodType<Point>;

export const textStyleSchema = z.object({
  fontFamily: z.string().min(1),
  fontSize: z.number().positive(),
  fill: z.number().int().min(0).max(0xffffff),
}) satisfies z.ZodType<TextStyle>;

export const graphicsCommandSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("moveTo"),
    x: z.number(),
    y: z.number(),
  }),
  z.object({
    kind: z.literal("lineTo"),
    x: z.number(),
    y: z.number(),
  }),
  z.object({
    kind: z.literal("closePath"),
  }),
  z.object({
    kind: z.literal("rect"),
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }),
  z.object({
    kind: z.literal("circle"),
    x: z.number(),
    y: z.number(),
    radius: z.number().nonnegative(),
  }),
  z.object({
    kind: z.literal("fill"),
    color: z.number().int().min(0).max(0xffffff),
    alpha: z.number().min(0).max(1),
  }),
  z.object({
    kind: z.literal("stroke"),
    color: z.number().int().min(0).max(0xffffff),
    alpha: z.number().min(0).max(1),
    width: z.number().nonnegative(),
  }),
]) satisfies z.ZodType<GraphicsCommand>;

export const visualElementSchema: z.ZodType<VisualElement> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("graphics"),
      commands: z.array(graphicsCommandSchema),
    }),
    z.object({
      kind: z.literal("text"),
      text: z.string(),
      x: z.number(),
      y: z.number(),
      style: textStyleSchema,
    }),
    z.object({
      kind: z.literal("svg"),
      assetId: z.string().min(1),
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    }),
    z.object({
      kind: z.literal("group"),
      x: z.number(),
      y: z.number(),
      rotation: z.number(),
      children: z.array(visualElementSchema),
    }),
  ]),
);

export const nodeVisualSchema = z.object({
  elements: z.array(visualElementSchema),
}) satisfies z.ZodType<NodeVisual>;

export const nodeDefinitionSchema = z.object({
  id: z.string().min(1),
  extensionId: z.string().min(1),
  label: z.string().min(1),
  visual: nodeVisualSchema,
}) satisfies z.ZodType<NodeDefinition>;

export const nodeInstanceSchema = z.object({
  id: z.string().min(1),
  definitionId: z.string().min(1),
  position: pointSchema,
}) satisfies z.ZodType<NodeInstance>;

export const registerNodePayloadSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  visual: nodeVisualSchema,
});

export const createNodePayloadSchema = z.object({
  definitionId: z.string().trim().min(1),
  position: pointSchema.optional(),
});

export const themeModeSchema = z.enum(["light", "dark"]);

export const handshakeReadyMessageSchema = z.object({
  type: z.literal(extensionProtocol.handshakeReadyType),
  protocolVersion: z.literal(extensionProtocol.version),
});

export const handshakeInitMessageSchema = z.object({
  type: z.literal(extensionProtocol.handshakeInitType),
  protocolVersion: z.literal(extensionProtocol.version),
  theme: themeModeSchema,
});

export const extensionHostEventSchema = z.discriminatedUnion("event", [
  z.object({
    event: z.literal(extensionHostEvents.themeChanged),
    payload: z.object({
      theme: themeModeSchema,
    }),
  }),
]);

export const extensionRpcRequestSchema = z.discriminatedUnion("method", [
  z.object({
    requestId: z.string().min(1),
    method: z.literal(extensionRpcMethods.registerNode),
    payload: registerNodePayloadSchema,
  }),
  z.object({
    requestId: z.string().min(1),
    method: z.literal(extensionRpcMethods.createNode),
    payload: createNodePayloadSchema,
  }),
]);

export const serializedAttemptErrorSchema = z.object({
  message: z.string().min(1),
});

export const extensionRpcResponseSchema = z.discriminatedUnion("success", [
  z.object({
    requestId: z.string().min(1),
    success: z.literal(true),
    value: z.unknown(),
  }),
  z.object({
    requestId: z.string().min(1),
    success: z.literal(false),
    error: serializedAttemptErrorSchema,
  }),
]);
