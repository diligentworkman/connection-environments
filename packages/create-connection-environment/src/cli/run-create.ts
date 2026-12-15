import { resolve } from "node:path";
import * as prompts from "@clack/prompts";
import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { createProject, formatNextSteps } from "./create-project.js";
import { infoMessages } from "./messages.js";
import {
  resolveOverwriteMode,
  resolvePackageName,
  resolveTargetDir,
} from "./prompts.js";
import type { RunCreateFlowParameters } from "./types.js";

export async function runCreateFlow({
  directoryArg,
  interactive,
  overwrite,
}: RunCreateFlowParameters): Promise<AttemptResult<void>> {
  if (interactive) {
    prompts.intro(infoMessages.intro);
  }
  const fail = <Value>(result: AttemptResult<Value>) => {
    if (!result.success && interactive) {
      prompts.cancel(result.error.message);
    }

    return result;
  };
  const targetDir = await resolveTargetDir({ directoryArg, interactive });
  if (targetDir === undefined) {
    return attempt.value(undefined);
  }
  const projectDirectoryPath = resolve(targetDir);
  const overwriteAttemptResult = await resolveOverwriteMode({
    targetDir,
    projectDirectoryPath,
    overwriteOption: overwrite,
    interactive,
  });
  if (!overwriteAttemptResult.success) {
    return fail(overwriteAttemptResult);
  }
  if (overwriteAttemptResult.value === "cancel") {
    return attempt.value(undefined);
  }
  const packageName = await resolvePackageName({
    projectDirectoryPath,
    interactive,
  });
  if (packageName === undefined) {
    return attempt.value(undefined);
  }
  if (interactive) {
    prompts.log.step(infoMessages.scaffoldingProject(projectDirectoryPath));
  }
  const createAttemptResult = await createProject({
    projectDirectoryPath,
    packageName,
    overwriteMode: overwriteAttemptResult.value,
  });
  if (!createAttemptResult.success) {
    return fail(createAttemptResult);
  }
  const nextStepsMessage = formatNextSteps(createAttemptResult.value);
  if (interactive) {
    prompts.outro(nextStepsMessage);
  } else {
    console.info(nextStepsMessage);
  }

  return attempt.value(undefined);
}
