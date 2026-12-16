export const allowedAssetMethods: readonly string[] = ["GET", "HEAD"];

export const contentTypes = {
  text: "text/plain; charset=utf-8",
  fallback: "application/octet-stream",
} as const;

export const clientAssets = {
  indexFileName: "index.html",
  textEncoding: "utf8",
  buildWaitTimeoutMs: 60_000,
  buildPollIntervalMs: 100,
} as const;

export const developmentReload = {
  revisionFileName: ".reload-revision",
  heartbeatIntervalMs: 1000,
} as const;
