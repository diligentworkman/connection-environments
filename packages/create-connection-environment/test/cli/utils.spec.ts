import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { projectDefaults } from "#src/cli/constants";
import {
  directoryExists,
  emptyDirectory,
  formatTargetDir,
  isDirectoryEmpty,
  isValidPackageName,
  toValidPackageName,
} from "#src/cli/utils";

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "cce-utils-"));
  tempDirs.push(dir);

  return dir;
}

describe("cliUtils", () => {
  afterEach(async () => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });
  it("normalizes target directory strings without mangling Windows separators", () => {
    expect(formatTargetDir("  my-app///  ")).toBe("my-app");
    expect(formatTargetDir("projects\\my-app\\")).toBe("projects\\my-app");
    expect(formatTargetDir("C:\\temp\\app/")).toBe("C:\\temp\\app");
    expect(formatTargetDir('bad<name>"?*')).toBe("badname");
  });
  it("validates and converts npm package names", () => {
    expect(isValidPackageName("my-app")).toBe(true);
    expect(isValidPackageName("@scope/my-app")).toBe(true);
    expect(isValidPackageName("My App")).toBe(false);
    expect(isValidPackageName("..foo")).toBe(false);
    expect(toValidPackageName("My App")).toBe("my-app");
    expect(toValidPackageName("..foo")).toBe("foo");
    expect(toValidPackageName("___bar")).toBe("bar");
    expect(toValidPackageName("...")).toBe(projectDefaults.targetDir);
  });
  it("checks directory existence and emptiness while ignoring .git", async () => {
    const dir = await createTempDir();
    expect(await directoryExists(dir)).toBe(true);
    expect(await directoryExists(join(dir, "missing"))).toBe(false);
    expect(await isDirectoryEmpty(dir)).toEqual({ success: true, value: true });
    await mkdir(join(dir, ".git"));
    expect(await isDirectoryEmpty(dir)).toEqual({ success: true, value: true });
    await writeFile(join(dir, "readme.txt"), "hi", "utf8");
    expect(await isDirectoryEmpty(dir)).toEqual({
      success: true,
      value: false,
    });
  });
  it("empties directory contents while preserving .git", async () => {
    const dir = await createTempDir();
    await mkdir(join(dir, ".git"));
    await mkdir(join(dir, "nested"));
    await writeFile(join(dir, ".git", "HEAD"), "ref: refs/heads/main", "utf8");
    await writeFile(join(dir, "nested", "file.txt"), "data", "utf8");
    await writeFile(join(dir, "package.json"), "{}", "utf8");
    const result = await emptyDirectory(dir);
    expect(result.success).toBe(true);
    expect(await readdir(dir)).toEqual([".git"]);
    expect(await readdir(join(dir, ".git"))).toEqual(["HEAD"]);
  });
});
