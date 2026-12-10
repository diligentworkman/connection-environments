import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { resolveExtension } from "#src/extensions/resolve-extension";
import type { ExtensionOperationDependencies } from "#src/extensions/types";

const projectDirectoryPath = resolve("test-environment");

function extensionFixture() {
  const packageDirectoryPath = resolve("installed-packages/demo-extension");
  const manifestPath = resolve(packageDirectoryPath, "package.json");
  const entryFilePath = resolve(packageDirectoryPath, "dist/index.html");
  const manifest = {
    name: "demo-extension",
    version: "0.1.0",
    "connection-environments": {
      extension: { manifestVersion: 1, entry: "./dist/index.html" },
    },
  };
  const dependencies = {
    resolvePackageManifestPath: vi.fn<ExtensionOperationDependencies["resolvePackageManifestPath"]>(
      async () => manifestPath,
    ),
    readTextFile: vi.fn(async (_path: string) => JSON.stringify(manifest)),
    realPath: vi.fn(async (path: string) => path),
    isFile: vi.fn(async (_path: string) => true),
  };

  return {
    input: { packageName: "demo-extension", projectDirectoryPath },
    dependencies,
    manifest,
    manifestPath,
    entryFilePath,
    packageDirectoryPath,
  };
}

describe("resolveExtension", () => {
  it("looks up package from consumer and returns validated paths", async () => {
    const fixture = extensionFixture();
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(
      fixture.dependencies.resolvePackageManifestPath,
    ).toHaveBeenCalledExactlyOnceWith({ packageName: "demo-extension", projectDirectoryPath });
    expect(fixture.dependencies.readTextFile).toHaveBeenCalledExactlyOnceWith(
      fixture.manifestPath,
    );
    expect(fixture.dependencies.isFile).toHaveBeenCalledExactlyOnceWith(
      fixture.entryFilePath,
    );
    expect(extensionResolutionAttemptResult).toEqual({
      success: true,
      value: {
        packageName: "demo-extension",
        packageVersion: "0.1.0",
        packageDirectoryPath: fixture.packageDirectoryPath,
        entryFilePath: fixture.entryFilePath,
        assetDirectoryPath: resolve(fixture.packageDirectoryPath, "dist"),
      },
      error: undefined,
    });
  });
  it("preserves lookup failure and stops before filesystem access", async () => {
    const fixture = extensionFixture();
    const cause = new Error("Package not installed");
    fixture.dependencies.resolvePackageManifestPath.mockRejectedValueOnce(
      cause,
    );
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.message).toBe(
      `Could not resolve extension "demo-extension" from ${projectDirectoryPath}.`,
    );
    expect(extensionResolutionAttemptResult.error?.cause).toBe(cause);
    expect(fixture.dependencies.realPath).not.toHaveBeenCalled();
    expect(fixture.dependencies.readTextFile).not.toHaveBeenCalled();
  });
  it("preserves package-directory resolution failure", async () => {
    const fixture = extensionFixture();
    const cause = new Error("Package directory missing");
    fixture.dependencies.realPath.mockRejectedValueOnce(cause);
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toBe(cause);
    expect(fixture.dependencies.readTextFile).not.toHaveBeenCalled();
  });
  it("rejects manifest symlink outside package before reading it", async () => {
    const fixture = extensionFixture();
    fixture.dependencies.realPath.mockImplementation(async (path) =>
      path === fixture.manifestPath ? resolve("private/package.json") : path,
    );
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toMatchObject({
      message: "Extension manifest must stay inside its package.",
    });
    expect(fixture.dependencies.readTextFile).not.toHaveBeenCalled();
  });
  it("preserves manifest-read failure", async () => {
    const fixture = extensionFixture();
    const cause = new Error("Permission denied");
    fixture.dependencies.readTextFile.mockRejectedValueOnce(cause);
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toBe(cause);
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
  });
  it("preserves malformed JSON error", async () => {
    const fixture = extensionFixture();
    fixture.dependencies.readTextFile.mockResolvedValueOnce("{");
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toBeInstanceOf(SyntaxError);
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
  });
  it.each([
    {
      name: "missing metadata",
      manifest: { name: "demo-extension", version: "0.1.0" },
    },
    {
      name: "unsupported manifest version",
      manifestVersion: 2,
      entry: "./dist/index.html",
    },
    {
      name: "absolute entry",
      manifestVersion: 1,
      entry: "/private/index.html",
    },
    {
      name: "URL entry",
      manifestVersion: 1,
      entry: "https://example.com/index.html",
    },
  ])("rejects $name", async (invalid) => {
    const fixture = extensionFixture();
    const manifest =
      "manifest" in invalid
        ? invalid.manifest
        : {
            ...fixture.manifest,
            "connection-environments": {
              extension: {
                manifestVersion: invalid.manifestVersion,
                entry: invalid.entry,
              },
            },
          };
    fixture.dependencies.readTextFile.mockResolvedValueOnce(
      JSON.stringify(manifest),
    );
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toBeInstanceOf(ZodError);
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
  });
  it("rejects entry escaping package before resolving target", async () => {
    const fixture = extensionFixture();
    fixture.manifest["connection-environments"].extension.entry =
      "./../private/index.html";
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toMatchObject({
      message: "Extension entry must stay inside its package.",
    });
    expect(fixture.dependencies.realPath).not.toHaveBeenCalledWith(
      resolve(fixture.packageDirectoryPath, "../private/index.html"),
    );
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
  });
  it("rejects entry symlink into similarly named sibling package", async () => {
    const fixture = extensionFixture();
    fixture.dependencies.realPath.mockImplementation(async (path) =>
      path === fixture.entryFilePath
        ? `${fixture.packageDirectoryPath}-other/index.html`
        : path,
    );
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toMatchObject({
      message: "Extension entry must stay inside its package.",
    });
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
  });
  it("preserves missing entry failure", async () => {
    const fixture = extensionFixture();
    const cause = new Error("Entry not found");
    fixture.dependencies.realPath.mockImplementation(async (path) => {
      if (path === fixture.entryFilePath) {
        throw cause;
      }
      return path;
    });
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toBe(cause);
    expect(fixture.dependencies.isFile).not.toHaveBeenCalled();
  });
  it("rejects directory used as entry", async () => {
    const fixture = extensionFixture();
    fixture.dependencies.isFile.mockResolvedValueOnce(false);
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toMatchObject({
      message: "Extension entry must be a regular file.",
    });
  });
  it("preserves file-inspection failure", async () => {
    const fixture = extensionFixture();
    const cause = new Error("File inspection failed");
    fixture.dependencies.isFile.mockRejectedValueOnce(cause);
    const extensionResolutionAttemptResult = await resolveExtension(fixture);
    expect(extensionResolutionAttemptResult.success).toBe(false);
    expect(extensionResolutionAttemptResult.error?.cause).toBe(cause);
  });
});
