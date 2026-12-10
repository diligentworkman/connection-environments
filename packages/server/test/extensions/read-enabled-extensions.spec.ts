import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { readEnabledExtensions } from "#src/extensions/read-enabled-extensions";

const projectDirectoryPath = resolve("test-environment");
const manifestPath = resolve(projectDirectoryPath, "package.json");

function environmentPackage(extensions: unknown) {
  return {
    "connection-environments": {
      environment: { extensions },
    },
  };
}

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
