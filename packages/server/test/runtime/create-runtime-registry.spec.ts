import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { ResolvedExtension } from "#src/extensions/types";
import { createRuntimeRegistry } from "#src/runtime/create-runtime-registry";

function resolvedExtension({
  packageName = "demo-extension",
  entryFilename = "index.html",
}: {
  packageName?: string;
  entryFilename?: string;
} = {}): ResolvedExtension {
  const packageDirectoryPath = resolve("installed-packages", packageName);
  const assetDirectoryPath = resolve(packageDirectoryPath, "dist");

  return {
    packageName,
    packageVersion: "0.1.0",
    packageDirectoryPath,
    assetDirectoryPath,
    entryFilePath: resolve(assetDirectoryPath, entryFilename),
  };
}

describe("createRuntimeRegistry", () => {
  it("assigns app hostname even without extensions", () => {
    const createId = vi.fn(() => "app-id");
    const registry = createRuntimeRegistry({
      input: { extensions: [] },
      dependencies: { createId },
    });
    expect(registry).toEqual({
      appHostname: "connection-environment-app-id.localhost",
      extensions: [],
    });
    expect(createId).toHaveBeenCalledTimes(1);
  });
  it("assigns separate IDs and hostnames while retaining extension order and metadata", () => {
    const extensions = [
      resolvedExtension(),
      resolvedExtension({ packageName: "@example/load-flow" }),
    ];
    const createId = vi.fn<() => string>()
      .mockReturnValueOnce("app-id")
      .mockReturnValueOnce("first-id")
      .mockReturnValueOnce("second-id");
    const registry = createRuntimeRegistry({
      input: { extensions },
      dependencies: { createId },
    });
    expect(registry).toEqual({
      appHostname: "connection-environment-app-id.localhost",
      extensions: [
        {
          ...extensions[0],
          runtimeId: "first-id",
          hostname: "ext-first-id.localhost",
          entryUrlPath: "/index.html",
        },
        {
          ...extensions[1],
          runtimeId: "second-id",
          hostname: "ext-second-id.localhost",
          entryUrlPath: "/index.html",
        },
      ],
    });
    expect(createId).toHaveBeenCalledTimes(3);
  });
  it.each([
    { entryFilename: "custom entry.html", entryUrlPath: "/custom%20entry.html" },
    { entryFilename: "entry#?%.html", entryUrlPath: "/entry%23%3F%25.html" },
    { entryFilename: "é.html", entryUrlPath: "/%C3%A9.html" },
  ])("encodes $entryFilename as URL path rooted at asset directory", ({ entryFilename, entryUrlPath }) => {
    const registry = createRuntimeRegistry({
      input: { extensions: [resolvedExtension({ entryFilename })] },
      dependencies: { createId: () => "test-id" },
    });
    expect(registry.extensions[0]?.entryUrlPath).toBe(entryUrlPath);
  });
  it("uses the fixed dev app hostname in development mode while keeping fresh extension IDs", () => {
    const createId = vi.fn(() => "ext-id");
    const extension = resolvedExtension();
    const registry = createRuntimeRegistry({
      input: { extensions: [extension], developmentMode: true },
      dependencies: { createId },
    });
    expect(registry.appHostname).toBe("connection-environment-dev.localhost");
    expect(registry.extensions[0]?.runtimeId).toBe("ext-id");
    expect(registry.extensions[0]?.hostname).toBe("ext-ext-id.localhost");
    expect(createId).toHaveBeenCalledTimes(1);
  });
  it("requests fresh app and extension IDs whenever registry is rebuilt", () => {
    let nextId = 0;
    const parameters = {
      input: { extensions: [resolvedExtension()] },
      dependencies: { createId: vi.fn(() => `id-${nextId++}`) },
    };
    const firstRegistry = createRuntimeRegistry(parameters);
    const secondRegistry = createRuntimeRegistry(parameters);
    expect(firstRegistry.appHostname).not.toBe(secondRegistry.appHostname);
    expect(firstRegistry.extensions[0]?.runtimeId).not.toBe(secondRegistry.extensions[0]?.runtimeId);
    expect(firstRegistry.extensions[0]?.hostname).not.toBe(secondRegistry.extensions[0]?.hostname);
    expect(parameters.dependencies.createId).toHaveBeenCalledTimes(4);
  });
  it("does not mutate resolved extensions or reuse their objects", () => {
    const extensions = [resolvedExtension()];
    const originalExtensions = structuredClone(extensions);
    const registry = createRuntimeRegistry({
      input: { extensions },
      dependencies: { createId: () => "test-id" },
    });
    expect(extensions).toEqual(originalExtensions);
    expect(registry.extensions).not.toBe(extensions);
    expect(registry.extensions[0]).not.toBe(extensions[0]);
  });
});
