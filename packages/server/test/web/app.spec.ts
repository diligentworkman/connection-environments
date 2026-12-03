import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { RuntimeRegistry } from "#src/runtime/index";
import { createApp } from "#src/web/index";

let fixtureDirectoryPath: string;
let clientDirectoryPath: string;
let runtimeRegistry: RuntimeRegistry;
let app: ReturnType<typeof createApp>;
const appOrigin = "http://app-test-id.localhost:4317";
const extensionOrigin = "http://ext-extension-test-id.localhost:4317";
const extensionHtml = "<!doctype html><title>Extension</title>";
const extensionScript = "export const ready = true;";
const clientHtml = "<!doctype html><title>Host client</title>";

beforeEach(async () => {
  fixtureDirectoryPath = await mkdtemp(resolve(tmpdir(), "connection-environments-web-"));
  const canonicalFixtureDirectoryPath = await realpath(fixtureDirectoryPath);
  clientDirectoryPath = resolve(canonicalFixtureDirectoryPath, "client");
  const packageDirectoryPath = resolve(canonicalFixtureDirectoryPath, "demo-extension");
  const assetDirectoryPath = resolve(packageDirectoryPath, "dist");
  const entryFilePath = resolve(assetDirectoryPath, "custom entry.html");
  await mkdir(clientDirectoryPath);
  await mkdir(resolve(assetDirectoryPath, "assets"), { recursive: true });
  await writeFile(resolve(clientDirectoryPath, "index.html"), clientHtml);
  await writeFile(entryFilePath, extensionHtml);
  await writeFile(resolve(assetDirectoryPath, "assets/main.js"), extensionScript);
  runtimeRegistry = {
    appHostname: "app-test-id.localhost",
    extensions: [{
      runtimeId: "extension-test-id",
      hostname: "ext-extension-test-id.localhost",
      packageName: "demo-extension",
      packageVersion: "0.1.0",
      packageDirectoryPath,
      assetDirectoryPath,
      entryFilePath,
      entryUrlPath: "/custom%20entry.html",
    }],
  };
  app = createApp({ runtimeRegistry, clientDirectoryPath, developmentReload: true });
});
afterEach(async () => {
  await rm(fixtureDirectoryPath, { recursive: true, force: true });
});

describe("extension discovery endpoint", () => {
  it("returns only public descriptors with encoded entry URL on extension hostname", async () => {
    const response = await app.request(`${appOrigin}/api/extensions?ignored=value`);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toEqual({
      extensions: [{
        packageName: "demo-extension",
        packageVersion: "0.1.0",
        runtimeId: "extension-test-id",
        entryUrl: "http://ext-extension-test-id.localhost:4317/custom%20entry.html",
      }],
    });
  });
  it("disables caching and restricts cross-origin resource use", async () => {
    const response = await app.request(`${appOrigin}/api/extensions`);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
  it("returns empty list when no extensions are available", async () => {
    const emptyApp = createApp({
      runtimeRegistry: { ...runtimeRegistry, extensions: [] },
      clientDirectoryPath,
    });
    const response = await emptyApp.request(`${appOrigin}/api/extensions`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ extensions: [] });
  });
  it("does not expose filesystem locations", async () => {
    const response = await app.request(`${appOrigin}/api/extensions`);
    const body = await response.text();
    expect(body).not.toContain("packageDirectoryPath");
    expect(body).not.toContain("assetDirectoryPath");
    expect(body).not.toContain("entryFilePath");
    expect(body).not.toContain(runtimeRegistry.extensions[0]!.packageDirectoryPath);
  });
  it("rejects unsupported request methods", async () => {
    const response = await app.request(`${appOrigin}/api/extensions`, { method: "POST" });
    expect(response.status).toBe(404);
  });
  it.each(["/api", "/api/unknown"])("keeps %s reserved instead of serving client files", async (path) => {
    const response = await app.request(`${appOrigin}${path}`);
    expect(response.status).toBe(404);
  });
});

describe("extension assets", () => {
  it.each(["/", "/custom%20entry.html"])("serves extension entry at %s", async (path) => {
    const response = await app.request(`${extensionOrigin}${path}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    expect(await response.text()).toBe(extensionHtml);
  });
  it("serves JavaScript with its MIME type", async () => {
    const response = await app.request(`${extensionOrigin}/assets/main.js`);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/javascript");
    expect(await response.text()).toBe(extensionScript);
  });
  it("returns metadata without a body for HEAD", async () => {
    const response = await app.request(`${extensionOrigin}/assets/main.js`, { method: "HEAD" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/javascript");
    expect(response.headers.get("Content-Length")).toBe(String(Buffer.byteLength(extensionScript)));
    expect(await response.text()).toBe("");
  });
  it("limits embedding to app origin without restricting device permissions", async () => {
    const response = await app.request(`${extensionOrigin}/`);
    expect(response.headers.get("Content-Security-Policy")).toBe(`frame-ancestors ${appOrigin}`);
    expect(response.headers.get("Permissions-Policy")).toBeNull();
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
  it("rejects unsupported methods on extension host", async () => {
    const response = await app.request(`${extensionOrigin}/`, { method: "POST" });
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, HEAD");
  });
  it("does not serve extension bundle from app hostname", async () => {
    const response = await app.request(`${appOrigin}/assets/main.js`);
    expect(response.status).toBe(404);
  });
});

describe("hostname isolation", () => {
  it.each([
    "ext-extension-test-id.localhost",
    "localhost",
    "127.0.0.1",
    "unknown.localhost",
    "app-old-id.localhost",
    "app-test-id.localhost.example.com",
    "child.app-test-id.localhost",
  ])("rejects registry requests on %s", async (hostname) => {
    const response = await app.request(`http://${hostname}:4317/api/extensions`);
    expect(response.status).toBe(404);
  });
  it("does not trust forwarded hostname headers", async () => {
    const response = await app.request("http://unknown.localhost:4317/api/extensions", {
      headers: {
        "X-Forwarded-Host": runtimeRegistry.appHostname,
        "Forwarded": `host=${runtimeRegistry.appHostname};proto=http`,
      },
    });
    expect(response.status).toBe(404);
  });
  it("serves client assets on app hostname", async () => {
    const response = await app.request(`${appOrigin}/index.html`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(clientHtml);
  });
  it.each(["/index.html", "/__dev/reload"])("does not expose host route %s on extension hostname", async (path) => {
    const response = await app.request(`http://ext-extension-test-id.localhost:4317${path}`);
    expect(response.status).toBe(404);
  });
});
