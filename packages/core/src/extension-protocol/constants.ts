export const extensionProtocol = {
  version: 1,
  handshakeReadyType: "ce.handshakeReady",
  handshakeInitType: "ce.handshakeInit",
} as const;

export const extensionRpcMethods = {
  registerNode: "graph.registerNode",
  createNode: "graph.createNode",
} as const;

export const extensionHostEvents = {
  themeChanged: "theme.changed",
} as const;
