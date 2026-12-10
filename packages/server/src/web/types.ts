import type { Hono } from "hono";
import type { RuntimeExtension, RuntimeRegistry } from "#src/runtime/index";

export type CreateResponseParameters = {
  requestMethod: string;
  body: BodyInit | null;
  status: number;
  headers: HeadersInit;
};

export type ExtensionAssetDependencies = {
  realPath(path: string): Promise<string>;
  isFile(path: string): Promise<boolean>;
  readFile(path: string): Promise<Uint8Array<ArrayBuffer>>;
};

export type CreateExtensionAssetResponseParameters = {
  input: {
    request: Request;
    runtimeExtension: RuntimeExtension;
    appHostname: string;
  };
  dependencies: ExtensionAssetDependencies & {
    logError?: (error: Error) => void;
  };
};

export type RegisterHostnameRoutingParameters = {
  app: Hono;
  runtimeRegistry: RuntimeRegistry;
};

export type RegisterClientAssetsParameters = {
  app: Hono;
  clientDirectoryPath: string;
  developmentReload: boolean;
};

export type RegisterExtensionRoutesParameters = {
  app: Hono;
  runtimeRegistry: RuntimeRegistry;
};

export type RegisterDevelopmentReloadParameters = {
  app: Hono;
  clientDirectoryPath: string;
};

export type ExtensionAsset = {
  filePath: string;
  content: Uint8Array<ArrayBuffer>;
};

export type ReadExtensionAssetParameters = {
  input: {
    assetDirectoryPath: string;
    entryFilePath: string;
    requestPathname: string;
  };
  dependencies: ExtensionAssetDependencies;
};

export type CreateAppParameters = {
  runtimeRegistry: RuntimeRegistry;
  clientDirectoryPath: string;
  developmentReload?: boolean;
};
