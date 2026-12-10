import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { attempt, isErrorWithCode } from "@connection-environments/shared/error";
import { streamSSE } from "hono/streaming";
import { errorMessages } from "#src/messages/index";
import {
  developmentReloadHeartbeatIntervalMs,
  developmentReloadRevisionFileName,
  textEncoding,
} from "./constants.js";
import type { RegisterDevelopmentReloadParameters } from "./types.js";

export function registerDevelopmentReload({
  app,
  clientDirectoryPath,
}: RegisterDevelopmentReloadParameters) {
  app.get("/__dev/reload", (c) => {
    const revision = c.req.query("revision");
    if (!revision) {
      return c.text(errorMessages.web.missingDevelopmentBuildRevision, 400);
    }
    c.header("Cache-Control", "no-store");
    c.header("X-Accel-Buffering", "no");

    return streamSSE(c, async (stream) => {
      while (!stream.aborted) {
        const revisionReadAttemptResult = await attempt(() =>
          readFile(
            resolve(clientDirectoryPath, developmentReloadRevisionFileName),
            textEncoding,
          ),
        );
        if (
          !revisionReadAttemptResult.success &&
          !isErrorWithCode({
            error: revisionReadAttemptResult.error,
            code: "ENOENT",
          })
        ) {
          throw revisionReadAttemptResult.error;
        }
        const currentRevision = revisionReadAttemptResult.success
          ? revisionReadAttemptResult.value
          : undefined;
        if (currentRevision && currentRevision !== revision) {
          await stream.writeSSE({ event: "reload", data: currentRevision });
          return;
        }
        await stream.write(": heartbeat\n\n");
        await stream.sleep(developmentReloadHeartbeatIntervalMs);
      }
    });
  });
}
