import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ensureExtensionsList,
  isPlainObject,
  readManifest,
  writeManifest,
} from "#src/cli/manifest";
import { errorMessages } from "#src/cli/messages";

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "ce-manifest-"));
  tempDirs.push(dir);

  return dir;
}

describe("manifest", () => {
  afterEach(async () => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });
  it("identifies plain objects", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ a: 1 })).toBe(true);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject("text")).toBe(false);
  });
  it("ensures connection-environments.environment.extensions is an array", () => {
    const emptyManifest: Record<string, unknown> = {};
    const emptyList = ensureExtensionsList(emptyManifest);
    expect(emptyList).toEqual([]);
    expect(emptyManifest).toEqual({
      "connection-environments": { environment: { extensions: [] } },
    });
    const existingManifest: Record<string, unknown> = {
      "connection-environments": {
        environment: { extensions: ["@demo/ext"] },
      },
    };
    const existingList = ensureExtensionsList(existingManifest);
    expect(existingList).toEqual(["@demo/ext"]);
  });
  it("writes and reads valid manifests", async () => {
    const dir = await createTempDir();
    const manifestPath = join(dir, "package.json");
    const manifest = { name: "test-env", private: true };
    const writeResult = await writeManifest({ manifestPath, manifest });
    expect(writeResult.success).toBe(true);
    const readResult = await readManifest(manifestPath);
    expect(readResult).toEqual({ success: true, value: manifest });
  });
  it("reports missing or invalid package manifests", async () => {
    const dir = await createTempDir();
    const missingPath = join(dir, "package.json");
    const missingResult = await readManifest(missingPath);
    expect(missingResult.success).toBe(false);
    expect(missingResult.error?.message).toBe(
      errorMessages.missingPackageManifest(missingPath),
    );
    await writeFile(missingPath, "{not-json", "utf8");
    const invalidJsonResult = await readManifest(missingPath);
    expect(invalidJsonResult.success).toBe(false);
    expect(invalidJsonResult.error?.message).toBe(
      errorMessages.invalidPackageManifest(missingPath),
    );
    await writeFile(missingPath, "[]", "utf8");
    const nonObjectResult = await readManifest(missingPath);
    expect(nonObjectResult.success).toBe(false);
    expect(nonObjectResult.error?.message).toBe(
      errorMessages.invalidPackageManifest(missingPath),
    );
  });
});
