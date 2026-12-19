export const errorMessages = {
  notInIframe: "connectHost must run inside an extension iframe",
  handshakeTimeout: "Timed out waiting for host handshake",
  requestTimeout: (method: string) => `Host request "${method}" timed out`,
  disconnected: "Host connection is closed",
  invalidResponse: "Host returned an invalid response payload",
};
