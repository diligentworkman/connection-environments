export const serverDefaults = {
  port: 3000,
  bindAddress: "127.0.0.1",
  protocol: "http",
} as const;

export const clientEntrySpecifiers = {
  development: "@connection-environments/client/development/index.html",
  production: "@connection-environments/client/index.html",
} as const;
