import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import type { ExtensionOperationDependencies } from "#src/extensions/index";
import {
  discoverExtensions,
  readEnabledExtensions,
  resolveExtension,
} from "#src/extensions/index";

const projectDirectoryPath = resolve("test-environment");
const manifestPath = resolve(projectDirectoryPath, "package.json");

function environmentPackage(extensions: unknown) {
  return {
    "connection-environments": {
      environment: { extensions },
    },
  };
}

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

function discoveryFixture(packageNames: Array<string>) {
  const files = new Map<string, string>([
    [manifestPath, JSON.stringify(environmentPackage(packageNames))],
  ]);
  for (const packageName of packageNames) {
    files.set(
      resolve("installed-packages", packageName, "package.json"),
      JSON.stringify({
        name: packageName,
        version: "0.1.0",
        "connection-environments": {
          extension: { manifestVersion: 1, entry: "./dist/index.html" },
        },
      }),
    );
  }
  const dependencies = {
    resolvePackageManifestPath: vi.fn<ExtensionOperationDependencies["resolvePackageManifestPath"]>(
      async ({ packageName }) =>
        resolve("installed-packages", packageName, "package.json"),
    ),
    readTextFile: vi.fn(async (path: string) => {
      const contents = files.get(path);
      if (contents === undefined) {
        throw new Error(`Unexpected fixture file: ${path}`);
      }

      return contents;
    }),
    realPath: vi.fn(async (path: string) => path),
    isFile: vi.fn(async (_path: string) => true),
  };

  return { input: { projectDirectoryPath }, dependencies, files };
}

describe("discoverExtensions", () => {
  it("resolves enabled packages in configured order", async () => {
    const packageNames = ["demo-extension", "@example/load-flow"];
    const fixture = discoveryFixture(packageNames);
    const extensionDiscoveryAttemptResult = await discoverExtensions(fixture);
    expect(extensionDiscoveryAttemptResult.success).toBe(true);
    expect(
      extensionDiscoveryAttemptResult.value?.extensions.map((extension) => extension.packageName),
    ).toEqual(packageNames);
    expect(extensionDiscoveryAttemptResult.value?.failures).toEqual([]);
    expect(fixture.dependencies.resolvePackageManifestPath.mock.calls).toEqual([
      [{ packageName: "demo-extension", projectDirectoryPath }],
      [{ packageName: "@example/load-flow", projectDirectoryPath }],
    ]);
  });
  it("retains valid packages and reports every failure without stopping discovery", async () => {
    const fixture = discoveryFixture([
      "missing-extension",
      "demo-extension",
      "invalid-extension",
    ]);
    const lookupError = new Error("Package not installed");
    fixture.dependencies.resolvePackageManifestPath.mockRejectedValueOnce(
      lookupError,
    );
    fixture.files.set(
      resolve("installed-packages/invalid-extension/package.json"),
      "{}",
    );
    const extensionDiscoveryAttemptResult = await discoverExtensions(fixture);
    expect(extensionDiscoveryAttemptResult.success).toBe(true);
    expect(
      extensionDiscoveryAttemptResult.value?.extensions.map((extension) => extension.packageName),
    ).toEqual(["demo-extension"]);
    expect(
      extensionDiscoveryAttemptResult.value?.failures.map((failure) => failure.packageName),
    ).toEqual(["missing-extension", "invalid-extension"]);
    expect(extensionDiscoveryAttemptResult.value?.failures[0]?.error.cause).toBe(lookupError);
    expect(extensionDiscoveryAttemptResult.value?.failures[1]?.error.cause).toBeInstanceOf(ZodError);
    expect(
      fixture.dependencies.resolvePackageManifestPath,
    ).toHaveBeenCalledTimes(3);
  });
  it("returns report even when every enabled package fails", async () => {
    const fixture = discoveryFixture(["first-extension", "second-extension"]);
    const cause = new Error("Packages unavailable");
    fixture.dependencies.resolvePackageManifestPath.mockRejectedValue(cause);
    const extensionDiscoveryAttemptResult = await discoverExtensions(fixture);
    expect(extensionDiscoveryAttemptResult.success).toBe(true);
    expect(extensionDiscoveryAttemptResult.value?.extensions).toEqual([]);
    expect(
      extensionDiscoveryAttemptResult.value?.failures.map((failure) => failure.packageName),
    ).toEqual(["first-extension", "second-extension"]);
    expect(
      fixture.dependencies.resolvePackageManifestPath,
    ).toHaveBeenCalledTimes(2);
  });
  it("returns invalid environment failure without guessing packages", async () => {
    const fixture = discoveryFixture(["demo-extension"]);
    fixture.files.set(manifestPath, "{}");
    const extensionDiscoveryAttemptResult = await discoverExtensions(fixture);
    expect(extensionDiscoveryAttemptResult.success).toBe(false);
    expect(extensionDiscoveryAttemptResult.error?.cause).toBeInstanceOf(ZodError);
    expect(
      fixture.dependencies.resolvePackageManifestPath,
    ).not.toHaveBeenCalled();
  });
  it("preserves environment read failure without attempting package lookup", async () => {
    const fixture = discoveryFixture(["demo-extension"]);
    const cause = new Error("Project manifest unavailable");
    fixture.dependencies.readTextFile.mockRejectedValueOnce(cause);
    const extensionDiscoveryAttemptResult = await discoverExtensions(fixture);
    expect(extensionDiscoveryAttemptResult.success).toBe(false);
    expect(extensionDiscoveryAttemptResult.error?.cause).toBe(cause);
    expect(
      fixture.dependencies.resolvePackageManifestPath,
    ).not.toHaveBeenCalled();
  });
});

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

describe("readEnabledExtensions", () => {
  it("reads project manifest and returns explicitly enabled extensions in order", async () => {
    const readTextFile = vi.fn(async (_path: string) =>
      JSON.stringify({
        ...environmentPackage(["demo-extension", "@example/load-flow"]),
        name: "consumer-project",
        dependencies: { "disabled-extension": "1.0.0" },
      }),
    );
    const enabledExtensionsReadAttemptResult = await readEnabledExtensions({
      input: { projectDirectoryPath },
      dependencies: { readTextFile },
    });
    expect(readTextFile).toHaveBeenCalledExactlyOnceWith(manifestPath);
    expect(enabledExtensionsReadAttemptResult).toEqual({
      success: true,
      value: ["demo-extension", "@example/load-flow"],
      error: undefined,
    });
  });
  it("preserves file-read failure and adds manifest path context", async () => {
    const cause = new Error("Permission denied");
    const enabledExtensionsReadAttemptResult = await readEnabledExtensions({
      input: { projectDirectoryPath },
      dependencies: {
        readTextFile: async () => {
          throw cause;
        },
      },
    });
    expect(enabledExtensionsReadAttemptResult.success).toBe(false);
    expect(enabledExtensionsReadAttemptResult.value).toBeUndefined();
    expect(enabledExtensionsReadAttemptResult.error?.message).toBe(`Could not read ${manifestPath}.`);
    expect(enabledExtensionsReadAttemptResult.error?.cause).toBe(cause);
  });
  it("reports malformed JSON with original parser error as cause", async () => {
    const enabledExtensionsReadAttemptResult = await readEnabledExtensions({
      input: { projectDirectoryPath },
      dependencies: { readTextFile: async () => "{" },
    });
    expect(enabledExtensionsReadAttemptResult.success).toBe(false);
    expect(enabledExtensionsReadAttemptResult.value).toBeUndefined();
    expect(enabledExtensionsReadAttemptResult.error?.message).toBe(`Invalid JSON in ${manifestPath}.`);
    expect(enabledExtensionsReadAttemptResult.error?.cause).toBeInstanceOf(SyntaxError);
  });
  it.each([
    { name: "non-object manifest", manifest: null },
    { name: "missing configuration", manifest: {} },
    {
      name: "missing environment",
      manifest: { "connection-environments": {} },
    },
    {
      name: "missing extension list",
      manifest: { "connection-environments": { environment: {} } },
    },
    { name: "empty extension list", manifest: environmentPackage([]) },
    {
      name: "non-array extension list",
      manifest: environmentPackage("demo-extension"),
    },
    { name: "non-string extension name", manifest: environmentPackage([42]) },
    { name: "empty extension name", manifest: environmentPackage([""]) },
    {
      name: "duplicate extension names",
      manifest: environmentPackage(["demo-extension", "demo-extension"]),
    },
  ])("rejects $name with schema error as cause", async ({ manifest }) => {
    const enabledExtensionsReadAttemptResult = await readEnabledExtensions({
      input: { projectDirectoryPath },
      dependencies: { readTextFile: async () => JSON.stringify(manifest) },
    });
    expect(enabledExtensionsReadAttemptResult.success).toBe(false);
    expect(enabledExtensionsReadAttemptResult.value).toBeUndefined();
    expect(enabledExtensionsReadAttemptResult.error?.message).toBe(
      `Invalid environment configuration in ${manifestPath}.`,
    );
    expect(enabledExtensionsReadAttemptResult.error?.cause).toBeInstanceOf(ZodError);
  });
});
