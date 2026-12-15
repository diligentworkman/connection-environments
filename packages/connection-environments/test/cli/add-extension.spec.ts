import { describe, expect, it } from "vitest";
import { extractPackageName } from "#src/cli/add-extension";
import { errorMessages } from "#src/cli/messages";

describe("extractPackageName", () => {
  it("extracts unscoped package names with or without versions", () => {
    expect(extractPackageName("demo-ext")).toEqual({
      success: true,
      value: "demo-ext",
    });
    expect(extractPackageName("demo-ext@^1.2.3")).toEqual({
      success: true,
      value: "demo-ext",
    });
    expect(extractPackageName("  demo-ext@latest  ")).toEqual({
      success: true,
      value: "demo-ext",
    });
  });
  it("extracts scoped package names with or without versions", () => {
    expect(extractPackageName("@scope/demo-ext")).toEqual({
      success: true,
      value: "@scope/demo-ext",
    });
    expect(extractPackageName("@scope/demo-ext@^0.1.0")).toEqual({
      success: true,
      value: "@scope/demo-ext",
    });
  });
  it("rejects empty, whitespace, relative, and malformed specifiers", () => {
    for (const invalid of [
      "",
      "   ",
      "bad specifier",
      "@scope",
      "@/pkg",
      "@scope/",
      "@scope/@1.0.0",
      "./local-pkg",
      "foo/bar",
      "@1.0.0",
    ]) {
      const result = extractPackageName(invalid);
      expect(result.success).toBe(false);
      expect(result.error?.message).toBe(
        errorMessages.invalidExtensionSpecifier(invalid),
      );
    }
  });
});
