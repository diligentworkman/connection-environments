import type { z } from "zod";
import type {
  createNodePayloadSchema,
  extensionHostEventSchema,
  extensionRpcRequestSchema,
  extensionRpcResponseSchema,
  handshakeInitMessageSchema,
  handshakeReadyMessageSchema,
  registerNodePayloadSchema,
  serializedAttemptErrorSchema,
  themeModeSchema,
} from "./schemas.js";

export type RegisterNodePayload = z.infer<typeof registerNodePayloadSchema>;
export type CreateNodePayload = z.infer<typeof createNodePayloadSchema>;
export type HandshakeReadyMessage = z.infer<typeof handshakeReadyMessageSchema>;
export type HandshakeInitMessage = z.infer<typeof handshakeInitMessageSchema>;
export type ExtensionRpcRequest = z.infer<typeof extensionRpcRequestSchema>;
export type SerializedAttemptError = z.infer<
  typeof serializedAttemptErrorSchema
>;
export type ExtensionRpcResponse = z.infer<typeof extensionRpcResponseSchema>;
export type ThemeMode = z.infer<typeof themeModeSchema>;
export type ExtensionHostEvent = z.infer<typeof extensionHostEventSchema>;
