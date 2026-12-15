import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runtimeCliName, runtimeCliVersionRange } from "#src/cli/constants";
import { createProject, formatNextSteps } from "#src/cli/create-project";
import { errorMessages } from "#src/cli/messages";

const tempDirs: string[] = [];

async function createTempDir(prefix = "cce-proj-"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);

  return dir;
}

describe("createProject", () => {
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
  it("scaffolds a fresh project manifest with runtime dependency and scripts", async () => {
    process.env.npm_config_user_agent = "pnpm/10.28.0";
    const dir = await createTempDir();
    const projectDir = join(dir, "my-circuit-app");
    const result = await createProject({
      projectDirectoryPath: projectDir,
      packageName: "my-circuit-app",
      overwriteMode: "ignore",
    });
    expect(result.success).toBe(true);
    if (!result.success) {
      return;
    }
    expect(result.value.packageManager).toBe("pnpm");
    const manifest = JSON.parse(
      await readFile(result.value.manifestPath, "utf8"),
    ) as Record<string, unknown>;
    expect(manifest).toEqual({
      name: "my-circuit-app",
      version: "0.0.1",
      private: true,
      type: "module",
      scripts: {
        start: "connection-environments start",
        "add-extension": "connection-environments add",
      },
      dependencies: {
        [runtimeCliName]: runtimeCliVersionRange,
      },
      [runtimeCliName]: {
        environment: {
          extensions: [],
        },
      },
    });
  });
  it("merges required fields into an existing package.json in ignore mode", async () => {
    const dir = await createTempDir();
    const manifestPath = join(dir, "package.json");
    await writeFile(
      manifestPath,
      JSON.stringify({
        name: "existing-app",
        scripts: { start: "custom-start", lint: "eslint ." },
        dependencies: { zod: "^4.0.0" },
      }),
      "utf8",
    );
    const result = await createProject({
      projectDirectoryPath: dir,
      packageName: "ignored-name",
      overwriteMode: "ignore",
    });
    expect(result.success).toBe(true);
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<
      string,
      unknown
    >;
    expect(manifest.name).toBe("existing-app");
    expect(manifest.scripts).toEqual({
      start: "custom-start",
      lint: "eslint .",
      "add-extension": "connection-environments add",
    });
    expect(manifest.dependencies).toEqual({
      zod: "^4.0.0",
      [runtimeCliName]: runtimeCliVersionRange,
    });
    expect(manifest[runtimeCliName]).toEqual({
      environment: { extensions: [] },
    });
  });
  it("replaces existing files in overwrite mode and fails on invalid json in ignore mode", async () => {
    const dir = await createTempDir();
    const staleFile = join(dir, "stale.txt");
    const manifestPath = join(dir, "package.json");
    await writeFile(staleFile, "old", "utf8");
    await writeFile(manifestPath, "{bad", "utf8");
    const failResult = await createProject({
      projectDirectoryPath: dir,
      packageName: "app",
      overwriteMode: "ignore",
    });
    expect(failResult.success).toBe(false);
    expect(failResult.error?.message).toBe(
      errorMessages.invalidPackageManifest(manifestPath),
    );
    const overwriteResult = await createProject({
      projectDirectoryPath: dir,
      packageName: "app",
      overwriteMode: "overwrite",
    });
    expect(overwriteResult.success).toBe(true);
    await expect(readFile(staleFile, "utf8")).rejects.toThrow();
  });
  it("formats next steps with quoted directories for spaces and omits cd for cwd", () => {
    const cwdSteps = formatNextSteps({
      manifestPath: join(process.cwd(), "package.json"),
      projectDirectoryPath: process.cwd(),
      packageManager: "pnpm",
    });
    expect(cwdSteps).not.toContain("  cd ");
    expect(cwdSteps).toContain("  pnpm install");
    const spacedSteps = formatNextSteps({
      manifestPath: join(process.cwd(), "my app", "package.json"),
      projectDirectoryPath: join(process.cwd(), "my app"),
      packageManager: "npm",
    });
    expect(spacedSteps).toContain('  cd "my app"');
    expect(spacedSteps).toContain("  npm install");
  });
});
