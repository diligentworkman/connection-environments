import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { isErrorWithCode } from "@connection-environments/shared/error";
import { streamSSE } from "hono/streaming";
import type { RegisterDevelopmentReloadParameters } from "./types.js";

export function registerDevelopmentReload({
  app,
  clientDirectoryPath,
}: RegisterDevelopmentReloadParameters) {
  app.get("/__dev/reload", (c) => {
    const revision = c.req.query("revision");
    if (!revision) {
      return c.text("Missing build revision", 400);
    }
    c.header("Cache-Control", "no-store");
    c.header("X-Accel-Buffering", "no");

    return streamSSE(c, async (stream) => {
      while (!stream.aborted) {
        let currentRevision: string | undefined;
        try {
          currentRevision = await readFile(
            resolve(clientDirectoryPath, ".reload-revision"),
            "utf8",
          );
        } catch (error) {
          if (!isErrorWithCode({ error, code: "ENOENT" })) {
            throw error;
          }
        }
        if (currentRevision && currentRevision !== revision) {
          await stream.writeSSE({ event: "reload", data: currentRevision });
          return;
        }
        await stream.write(": heartbeat\n\n");
        await stream.sleep(1000);
      }
    });
  });
}
