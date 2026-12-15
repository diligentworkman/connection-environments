import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { detectPackageManager } from "#src/cli/package-manager";

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "ce-pm-"));
  tempDirs.push(dir);

  return dir;
}

describe("detectPackageManager", () => {
  const originalUserAgent = process.env.npm_config_user_agent;
  afterEach(async () => {
    if (originalUserAgent === undefined) {
      delete process.env.npm_config_user_agent;
    } else {
      process.env.npm_config_user_agent = originalUserAgent;
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });
  it("detects package manager from lockfiles before user agent", async () => {
    process.env.npm_config_user_agent = "npm/10.0.0";
    for (const [lockfile, expected] of [
      ["pnpm-lock.yaml", "pnpm"],
      ["yarn.lock", "yarn"],
      ["bun.lock", "bun"],
      ["package-lock.json", "npm"],
    ] as const) {
      const dir = await createTempDir();
      await writeFile(join(dir, lockfile), "", "utf8");
      expect(await detectPackageManager(dir)).toBe(expected);
    }
  });
  it("falls back to npm_config_user_agent and then npm", async () => {
    const dir = await createTempDir();
    process.env.npm_config_user_agent = "pnpm/10.28.0 node/v22.12.0";
    expect(await detectPackageManager(dir)).toBe("pnpm");
    process.env.npm_config_user_agent = "yarn/4.0.0";
    expect(await detectPackageManager(dir)).toBe("yarn");
    process.env.npm_config_user_agent = "bun/1.2.0";
    expect(await detectPackageManager(dir)).toBe("bun");
    delete process.env.npm_config_user_agent;
    expect(await detectPackageManager(dir)).toBe("npm");
  });
});
