import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  detectPackageManager,
  formatAddExtensionCommand,
  formatInstallCommand,
  formatStartCommand,
} from "#src/cli/package-manager";

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "cce-pm-"));
  tempDirs.push(dir);

  return dir;
}

describe("packageManager", () => {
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
  it("detects package manager from lockfile, user agent, or default", async () => {
    const dir = await createTempDir();
    delete process.env.npm_config_user_agent;
    expect(await detectPackageManager(dir)).toBe("npm");
    process.env.npm_config_user_agent = "pnpm/10.28.0";
    expect(await detectPackageManager(dir)).toBe("pnpm");
    await writeFile(join(dir, "yarn.lock"), "", "utf8");
    expect(await detectPackageManager(dir)).toBe("yarn");
  });
  it("formats install, add-extension, and start commands per package manager", () => {
    expect(formatInstallCommand("npm")).toBe("npm install");
    expect(formatInstallCommand("pnpm")).toBe("pnpm install");
    expect(formatInstallCommand("yarn")).toBe("yarn");
    expect(formatInstallCommand("bun")).toBe("bun install");
    expect(
      formatAddExtensionCommand({
        packageManager: "npm",
        examplePackage: "@demo/ext",
      }),
    ).toBe("npm run add-extension -- @demo/ext");
    expect(
      formatAddExtensionCommand({
        packageManager: "pnpm",
        examplePackage: "@demo/ext",
      }),
    ).toBe("pnpm add-extension @demo/ext");
    expect(
      formatAddExtensionCommand({
        packageManager: "yarn",
        examplePackage: "@demo/ext",
      }),
    ).toBe("yarn add-extension @demo/ext");
    expect(
      formatAddExtensionCommand({
        packageManager: "bun",
        examplePackage: "@demo/ext",
      }),
    ).toBe("bun run add-extension @demo/ext");
    expect(formatStartCommand("pnpm")).toBe("pnpm start");
  });
});
