import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { attempt, isErrorWithCode } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import { web } from "#src/messages/errors";

export async function waitForClientBuild(
  clientDirectoryPath: string,
): Promise<AttemptResult<void>> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const clientBuildReadAttemptResult = await attempt(async () =>
      await Promise.all([
        readFile(resolve(clientDirectoryPath, "index.html"), "utf8"),
        readFile(resolve(clientDirectoryPath, ".reload-revision"), "utf8"),
      ]),
    );
    if (clientBuildReadAttemptResult.success) {
      const [html, revision] = clientBuildReadAttemptResult.value;
      if (
        revision &&
        html.includes(`new EventSource('/__dev/reload?revision=${revision}')`)
      ) {
        return attempt.value(undefined);
      }
    } else if (!isErrorWithCode({ error: clientBuildReadAttemptResult.error, code: "ENOENT" })) {
      return clientBuildReadAttemptResult;
    }
    await setTimeout(100);
  }

  return attempt.error({
    message: web.clientDevelopmentBuildTimeout,
    cause: undefined,
  });
}
