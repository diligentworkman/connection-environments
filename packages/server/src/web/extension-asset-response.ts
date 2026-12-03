import { defineOperation } from "@connection-environments/shared/operation";
import { getMimeType } from "hono/utils/mime";
import { web } from "#src/messages/errors";
import { readExtensionAsset } from "./read-extension-asset.js";
import { createResponse } from "./response.js";
import type { CreateExtensionAssetResponseParameters } from "./types.js";

const allowedAssetMethods = ["GET", "HEAD"];
const textContentType = "text/plain; charset=utf-8";
const fallbackContentType = "application/octet-stream";

export const createExtensionAssetResponse = defineOperation(
  async ({
    input: { request, runtimeExtension, appHostname },
    dependencies,
  }: CreateExtensionAssetResponseParameters): Promise<Response> => {
    const requestUrl = new URL(request.url);
    const appUrl = new URL(requestUrl);
    appUrl.hostname = appHostname;
    const headers = new Headers({
      "Cache-Control": "no-store",
      "Content-Type": textContentType,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": `frame-ancestors ${appUrl.origin}`,
    });
    if (!allowedAssetMethods.includes(request.method)) {
      headers.set("Allow", allowedAssetMethods.join(", "));

      return createResponse({
        requestMethod: request.method,
        body: web.extensionAssetMethodNotAllowed,
        status: 405,
        headers,
      });
    }
    const assetReadAttemptResult = await readExtensionAsset({
      input: {
        assetDirectoryPath: runtimeExtension.assetDirectoryPath,
        entryFilePath: runtimeExtension.entryFilePath,
        requestPathname: requestUrl.pathname,
      },
      dependencies,
    });
    if (!assetReadAttemptResult.success) {
      console.error(assetReadAttemptResult.error);

      return createResponse({
        requestMethod: request.method,
        body: web.extensionAssetRequestFailed,
        status: 500,
        headers,
      });
    }
    if (!assetReadAttemptResult.value) {
      return createResponse({
        requestMethod: request.method,
        body: web.extensionAssetNotFound,
        status: 404,
        headers,
      });
    }
    const asset = assetReadAttemptResult.value;
    headers.set(
      "Content-Type",
      getMimeType(asset.filePath) ?? fallbackContentType,
    );
    headers.set("Content-Length", String(asset.content.byteLength));

    return createResponse({
      requestMethod: request.method,
      body: asset.content,
      status: 200,
      headers,
    });
  },
);
