import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { discoverExtensions } from "#src/extensions/discover-extensions";
import type { ExtensionOperationDependencies } from "#src/extensions/types";

const projectDirectoryPath = resolve("test-environment");
const manifestPath = resolve(projectDirectoryPath, "package.json");

function environmentPackage(extensions: unknown) {
  return {
    "connection-environments": {
      environment: { extensions },
    },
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
