import { basename } from "node:path";
import * as prompts from "@clack/prompts";
import {
  attempt,
  type AttemptResult,
} from "@connection-environments/shared/error";
import { projectDefaults } from "./constants.js";
import { errorMessages, infoMessages } from "./messages.js";
import type { OverwriteMode } from "./types.js";
import {
  directoryExists,
  formatTargetDir,
  isDirectoryEmpty,
  isValidPackageName,
  toValidPackageName,
} from "./utils.js";

function handleCancel(): void {
  prompts.cancel(infoMessages.operationCancelled);
}

export async function resolveTargetDir({
  directoryArg,
  interactive,
}: {
  directoryArg?: string;
  interactive: boolean;
}): Promise<string | undefined> {
  if (directoryArg !== undefined) {
    const formatted = formatTargetDir(directoryArg);
    return formatted.length > 0 ? formatted : projectDefaults.targetDir;
  }
  if (!interactive) {
    return projectDefaults.targetDir;
  }
  const projectNameResult = await prompts.text({
    message: infoMessages.projectNamePrompt,
    defaultValue: projectDefaults.targetDir,
    placeholder: projectDefaults.targetDir,
    validate: (value) => {
      if (!value || formatTargetDir(value).length > 0) {
        return undefined;
      }
      return infoMessages.invalidProjectName;
    },
  });
  if (prompts.isCancel(projectNameResult)) {
    handleCancel();
    return undefined;
  }
  const formatted = formatTargetDir(projectNameResult);
  return formatted.length > 0 ? formatted : projectDefaults.targetDir;
}

export async function resolveOverwriteMode({
  targetDir,
  projectDirectoryPath,
  overwriteOption,
  interactive,
}: {
  targetDir: string;
  projectDirectoryPath: string;
  overwriteOption: boolean;
  interactive: boolean;
}): Promise<AttemptResult<OverwriteMode>> {
  if (!(await directoryExists(projectDirectoryPath))) {
    return attempt.value("ignore");
  }
  const emptyAttemptResult = await isDirectoryEmpty(projectDirectoryPath);
  if (!emptyAttemptResult.success) {
    return emptyAttemptResult;
  }
  if (emptyAttemptResult.value) {
    return attempt.value("ignore");
  }
  if (overwriteOption) {
    return attempt.value("overwrite");
  }
  if (!interactive) {
    return attempt.error({
      message: errorMessages.nonEmptyDirectory(targetDir),
      cause: undefined,
    });
  }
  const overwriteResult = await prompts.select<OverwriteMode>({
    message: infoMessages.nonEmptyDirectoryPrompt(targetDir),
    options: [
      { label: infoMessages.overwriteCancelLabel, value: "cancel" },
      { label: infoMessages.overwriteRemoveLabel, value: "overwrite" },
      { label: infoMessages.overwriteIgnoreLabel, value: "ignore" },
    ],
  });
  if (prompts.isCancel(overwriteResult) || overwriteResult === "cancel") {
    handleCancel();

    return attempt.value("cancel");
  }

  return attempt.value(overwriteResult);
}

export async function resolvePackageName({
  projectDirectoryPath,
  interactive,
}: {
  projectDirectoryPath: string;
  interactive: boolean;
}): Promise<string | undefined> {
  const baseName = basename(projectDirectoryPath);
  if (isValidPackageName(baseName)) {
    return baseName;
  }
  const suggestedName = toValidPackageName(baseName);
  if (!interactive) {
    return suggestedName;
  }
  const packageNameResult = await prompts.text({
    message: infoMessages.packageNamePrompt,
    defaultValue: suggestedName,
    placeholder: suggestedName,
    validate: (value) => {
      if (value && !isValidPackageName(value)) {
        return infoMessages.invalidPackageName;
      }

      return undefined;
    },
  });
  if (prompts.isCancel(packageNameResult)) {
    handleCancel();

    return undefined;
  }

  return packageNameResult.trim().length > 0
    ? packageNameResult
    : suggestedName;
}
