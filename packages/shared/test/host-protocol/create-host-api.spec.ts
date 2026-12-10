import { hc } from "hono/client";
import { describe, expect, it, vi } from "vitest";
import { createHostApi } from "#src/host-protocol/create-host-api";
import type { ExtensionDescriptor, HostApi } from "#src/host-protocol/types";

describe("createHostApi", () => {
  it("passes request origin to listExtensions and returns JSON with security headers", async () => {
    const appOrigin = "http://app-test.localhost:3000";
    const descriptors: ExtensionDescriptor[] = [
      {
        packageName: "demo-extension",
        packageVersion: "1.0.0",
        runtimeId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        entryUrl:
          "http://ext-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.localhost:3000/index.html",
      },
    ];
    const listExtensions = vi.fn().mockReturnValue(descriptors);
    const hostApi = createHostApi({ listExtensions });
    const client = hc<HostApi>(appOrigin, {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        hostApi.request(input, init),
    });
    const response = await client.api.extensions.$get();
    expect(listExtensions).toHaveBeenCalledExactlyOnceWith(appOrigin);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe(
      "same-origin",
    );
    expect(await response.json()).toEqual({ extensions: descriptors });
  });
});
