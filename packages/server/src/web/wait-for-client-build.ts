import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { attempt, isErrorWithCode } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import { errorMessages } from "#src/messages/index";
import {
  clientBuildPollIntervalMs,
  clientBuildWaitTimeoutMs,
  clientIndexFileName,
  developmentReloadRevisionFileName,
  textEncoding,
} from "./constants.js";

export async function waitForClientBuild(
  clientDirectoryPath: string,
): Promise<AttemptResult<void>> {
  const deadline = Date.now() + clientBuildWaitTimeoutMs;
  while (Date.now() < deadline) {
    const clientBuildReadAttemptResult = await attempt(async () =>
      await Promise.all([
        readFile(resolve(clientDirectoryPath, clientIndexFileName), textEncoding),
        readFile(
          resolve(clientDirectoryPath, developmentReloadRevisionFileName),
          textEncoding,
        ),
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
    await setTimeout(clientBuildPollIntervalMs);
  }

  return attempt.error({
    message: errorMessages.web.clientDevelopmentBuildTimeout,
    cause: undefined,
  });
}
