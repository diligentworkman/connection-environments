import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { readExtensionAsset } from "#src/web/read-extension-asset";

function assetFixture(requestPathname = "/") {
  const assetDirectoryPath = resolve("installed-packages/demo-extension/dist");
  const entryFilePath = resolve(assetDirectoryPath, "custom-entry.html");
  const content = Uint8Array.from([0, 127, 128, 255]);
  const dependencies = {
    realPath: vi.fn(async (path: string) => path),
    isFile: vi.fn(async (_path: string) => true),
    readFile: vi.fn(async (_path: string) => content),
  };

  return {
    input: { assetDirectoryPath, entryFilePath, requestPathname },
    dependencies,
    content,
  };
}

describe("readExtensionAsset", () => {
  it("maps root request to declared entry file and preserves bytes", async () => {
    const fixture = assetFixture();
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult).toEqual({
      success: true,
      value: { filePath: fixture.input.entryFilePath, content: fixture.content },
      error: undefined,
    });
    expect(assetReadAttemptResult.value?.content).toBe(fixture.content);
    expect(fixture.dependencies.realPath).toHaveBeenCalledExactlyOnceWith(fixture.input.entryFilePath);
    expect(fixture.dependencies.isFile).toHaveBeenCalledExactlyOnceWith(fixture.input.entryFilePath);
    expect(fixture.dependencies.readFile).toHaveBeenCalledExactlyOnceWith(fixture.input.entryFilePath);
  });
  it.each([
    { requestPathname: "/assets/main.js", relativeFilePath: "assets/main.js" },
    { requestPathname: "/assets/custom%20%23%3F%25.js", relativeFilePath: "assets/custom #?%.js" },
    { requestPathname: "/assets/%C3%A9.svg", relativeFilePath: "assets/é.svg" },
    { requestPathname: "/assets/%252e%252e/main.js", relativeFilePath: "assets/%2e%2e/main.js" },
  ])("resolves $requestPathname beneath asset root with exactly one decode", async ({ requestPathname, relativeFilePath }) => {
    const fixture = assetFixture(requestPathname);
    const expectedFilePath = resolve(fixture.input.assetDirectoryPath, relativeFilePath);
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult.success).toBe(true);
    expect(assetReadAttemptResult.value?.filePath).toBe(expectedFilePath);
    expect(fixture.dependencies.readFile).toHaveBeenCalledExactlyOnceWith(expectedFilePath);
  });
  it.each([
    "",
    "assets/main.js",
    "//other-host/main.js",
    "/%2Fother-host/main.js",
    "/../package.json",
    "/assets/../../package.json",
    "/%2e%2e/package.json",
    "/assets/%2E%2E/package.json",
    "/assets%2f..%2fpackage.json",
    "/assets\\main.js",
    "/assets%5Cmain.js",
    "/asset\0.js",
    "/asset%00.js",
    "/invalid%.js",
    "/invalid%C3%28.js",
  ])("rejects invalid path %j before filesystem access", async (requestPathname) => {
    const fixture = assetFixture(requestPathname);
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult).toEqual({ success: true, value: undefined, error: undefined });
    expect(fixture.dependencies.realPath).not.toHaveBeenCalled();
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
    expect(fixture.dependencies.readFile).not.toHaveBeenCalled();
  });
  it("rejects entry file outside asset root before filesystem access", async () => {
    const fixture = assetFixture();
    fixture.input.entryFilePath = resolve(fixture.input.assetDirectoryPath, "../private.html");
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult).toEqual({ success: true, value: undefined, error: undefined });
    expect(fixture.dependencies.realPath).not.toHaveBeenCalled();
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
    expect(fixture.dependencies.readFile).not.toHaveBeenCalled();
  });
  it.each(["../private.js", "../dist-other/private.js"])("rejects symlink target %s outside asset root", async (relativeTargetPath) => {
    const fixture = assetFixture("/assets/link.js");
    fixture.dependencies.realPath.mockResolvedValue(resolve(fixture.input.assetDirectoryPath, relativeTargetPath));
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult).toEqual({ success: true, value: undefined, error: undefined });
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
    expect(fixture.dependencies.readFile).not.toHaveBeenCalled();
  });
  it("reads canonical symlink target when it stays inside asset root", async () => {
    const fixture = assetFixture("/assets/link.js");
    const canonicalFilePath = resolve(fixture.input.assetDirectoryPath, "assets/actual.js");
    fixture.dependencies.realPath.mockResolvedValue(canonicalFilePath);
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult.value?.filePath).toBe(canonicalFilePath);
    expect(fixture.dependencies.isFile).toHaveBeenCalledExactlyOnceWith(canonicalFilePath);
    expect(fixture.dependencies.readFile).toHaveBeenCalledExactlyOnceWith(canonicalFilePath);
  });
  it("does not read directories or other non-regular files", async () => {
    const fixture = assetFixture("/assets");
    fixture.dependencies.isFile.mockResolvedValue(false);
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult).toEqual({ success: true, value: undefined, error: undefined });
    expect(fixture.dependencies.readFile).not.toHaveBeenCalled();
  });
  it.each([
    { operation: "realPath", code: "ENOENT" },
    { operation: "realPath", code: "ENOTDIR" },
    { operation: "isFile", code: "ENOENT" },
    { operation: "isFile", code: "ENOTDIR" },
    { operation: "readFile", code: "ENOENT" },
    { operation: "readFile", code: "ENOTDIR" },
  ] as const)("returns no asset when $operation fails with $code", async ({ operation, code }) => {
    const fixture = assetFixture();
    fixture.dependencies[operation].mockRejectedValue(Object.assign(new Error("File unavailable"), { code }));
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult).toEqual({ success: true, value: undefined, error: undefined });
    if (operation === "realPath") {
      expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
    }
    if (operation !== "readFile") {
      expect(fixture.dependencies.readFile).not.toHaveBeenCalled();
    }
  });
  it.each(["realPath", "isFile", "readFile"] as const)("preserves operational failure from %s with file context", async (operation) => {
    const fixture = assetFixture();
    const cause = Object.assign(new Error("Permission denied"), { code: "EACCES" });
    fixture.dependencies[operation].mockRejectedValue(cause);
    const assetReadAttemptResult = await readExtensionAsset(fixture);
    expect(assetReadAttemptResult.success).toBe(false);
    expect(assetReadAttemptResult.value).toBeUndefined();
    expect(assetReadAttemptResult.error?.message).toBe(`Could not read extension asset ${fixture.input.entryFilePath}.`);
    expect(assetReadAttemptResult.error?.cause).toBe(cause);
    if (operation === "realPath") {
      expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
    }
    if (operation !== "readFile") {
      expect(fixture.dependencies.readFile).not.toHaveBeenCalled();
    }
  });
});
