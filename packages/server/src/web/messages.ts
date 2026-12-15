export const errorMessages = {
  extensionAssetNotFound: "Not Found",
  extensionAssetRequestFailed: "Internal Server Error",
  extensionAssetMethodNotAllowed: "Method Not Allowed",
  clientDevelopmentBuildTimeout:
    "Timed out waiting for client development build. Run pnpm dev from workspace root to start all watchers.",
  couldNotReadExtensionAsset: (path: string) =>
    `Could not read extension asset ${path}.`,
  missingDevelopmentBuildRevision: "Missing build revision",
};
