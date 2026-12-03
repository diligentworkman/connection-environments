import { describe, expect, it, vi } from "vitest";
import { loadExtensionRegistry } from "#src/extensions/load-extension-registry";

const appOrigin = "http://app-test.localhost:3000";
const runtimeId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const descriptor = {
  packageName: "demo-extension",
  packageVersion: "1.0.0",
  runtimeId,
  entryUrl: `http://ext-${runtimeId}.localhost:3000/index.html`,
};

async function loadResponse(response: Response) {
  return await loadExtensionRegistry({
    input: { appOrigin },
    dependencies: { fetch: vi.fn().mockResolvedValue(response) },
  });
}

describe("loadExtensionRegistry", () => {
  it("requests registry from app origin without following redirects", async () => {
    const signal = new AbortController().signal;
    const fetch = vi
      .fn()
      .mockResolvedValue(Response.json({ extensions: [descriptor] }));
    const registryLoadAttemptResult = await loadExtensionRegistry({
      input: { appOrigin, signal },
      dependencies: { fetch },
    });

    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      new URL("/api/extensions", appOrigin).href,
      expect.objectContaining({
        method: "GET",
        redirect: "error",
        signal,
      }),
    );
    expect(registryLoadAttemptResult.value).toEqual({
      extensions: [descriptor],
      failures: [],
    });
  });
  it("keeps valid entries and reports malformed descriptors and wrong origins", async () => {
    const otherRuntimeId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const registryLoadAttemptResult = await loadResponse(
      Response.json({
        extensions: [
          null,
          descriptor,
          { ...descriptor, runtimeId: otherRuntimeId },
        ],
      }),
    );
    expect(registryLoadAttemptResult.success).toBe(true);
    expect(registryLoadAttemptResult.value?.extensions).toEqual([descriptor]);
    expect(
      registryLoadAttemptResult.value?.failures.map(
        ({ entryIndex }) => entryIndex,
      ),
    ).toEqual([0, 2]);
  });
  it("rejects all entries sharing an ID, even if one descriptor is malformed", async () => {
    const registryLoadAttemptResult = await loadResponse(
      Response.json({
        extensions: [descriptor, { runtimeId: runtimeId.toUpperCase() }],
      }),
    );
    expect(registryLoadAttemptResult.success).toBe(true);
    expect(registryLoadAttemptResult.value?.extensions).toEqual([]);
    expect(
      registryLoadAttemptResult.value?.failures.map(
        ({ entryIndex }) => entryIndex,
      ),
    ).toEqual([0, 1]);
  });
  it.each([
    ["HTTP failure", () => new Response(null, { status: 503 })],
    ["invalid JSON", () => new Response("{")],
    ["invalid envelope", () => Response.json({ extensions: null })],
  ] as const)("fails the whole load on %s", async (_name, makeResponse) => {
    const registryLoadAttemptResult = await loadResponse(makeResponse());
    expect(registryLoadAttemptResult.success).toBe(false);
    expect(registryLoadAttemptResult.error?.cause).toBeInstanceOf(Error);
  });
});
