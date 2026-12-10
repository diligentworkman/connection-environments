import { mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nodeJsExtensionAssetDependencies } from "#src/web/node-js";

let fixtureDirectoryPath: string;
let filePath: string;
const fileContent = Uint8Array.from([0, 127, 128, 255]);

beforeEach(async () => {
  fixtureDirectoryPath = await mkdtemp(resolve(tmpdir(), "connection-environments-node-js-"));
  filePath = resolve(fixtureDirectoryPath, "asset.bin");
  await writeFile(filePath, fileContent);
});
afterEach(async () => {
  await rm(fixtureDirectoryPath, { recursive: true, force: true });
});

describe("nodeJsExtensionAssetDependencies", () => {
  it("reads raw file bytes without text decoding", async () => {
    const content = await nodeJsExtensionAssetDependencies.readFile(filePath);
    expect(content).toBeInstanceOf(Uint8Array);
    expect([...content]).toEqual([...fileContent]);
  });
  it("resolves symlink to canonical target path", async () => {
    const linkPath = resolve(fixtureDirectoryPath, "linked-asset.bin");
    await symlink(filePath, linkPath, "file");
    const canonicalFilePath = await nodeJsExtensionAssetDependencies.realPath(linkPath);
    expect(canonicalFilePath).toBe(await realpath(filePath));
  });
  it("recognizes regular file", async () => {
    expect(await nodeJsExtensionAssetDependencies.isFile(filePath)).toBe(true);
  });
  it("rejects directory as regular file", async () => {
    expect(await nodeJsExtensionAssetDependencies.isFile(fixtureDirectoryPath)).toBe(false);
  });
  it.each(["readFile", "realPath", "isFile"] as const)("preserves missing-file error from %s", async (operation) => {
    const missingFilePath = resolve(fixtureDirectoryPath, "missing.bin");
    await expect(nodeJsExtensionAssetDependencies[operation](missingFilePath)).rejects.toMatchObject({
      code: "ENOENT",
    });
  });
});
