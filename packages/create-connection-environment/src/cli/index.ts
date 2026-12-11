#!/usr/bin/env node

import { basename, resolve } from "node:path";
import * as prompts from "@clack/prompts";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { Command } from "commander";
import { infoMessages } from "#src/messages/index";
import { commandArguments, defaultTargetDir, name, options } from "./constants.js";
import { createProject, formatNextSteps } from "./create-project.js";
import type { CreateCliOptions, OverwriteMode } from "./types.js";
import {
  directoryExists,
  formatTargetDir,
  isDirectoryEmpty,
  isValidPackageName,
  toValidPackageName,
} from "./utils.js";

function handleCancel(): void {
  prompts.cancel(infoMessages.cli.operationCancelled);
}

async function resolveTargetDir({
  directoryArg,
  interactive,
}: {
  directoryArg?: string;
  interactive: boolean;
}): Promise<AttemptResult<string | undefined>> {
  if (directoryArg !== undefined) {
    const formatted = formatTargetDir(directoryArg);
    return attempt.value(formatted.length > 0 ? formatted : defaultTargetDir);
  }

  if (!interactive) {
    return attempt.value(defaultTargetDir);
  }

  const projectNameResult = await prompts.text({
    message: infoMessages.cli.projectNamePrompt,
    defaultValue: defaultTargetDir,
    placeholder: defaultTargetDir,
    validate: (value) => {
      if (!value || formatTargetDir(value).length > 0) {
        return undefined;
      }
      return infoMessages.cli.invalidProjectName;
    },
  });

  if (prompts.isCancel(projectNameResult)) {
    handleCancel();
    return attempt.value(undefined);
  }

  const formatted = formatTargetDir(projectNameResult);
  return attempt.value(formatted.length > 0 ? formatted : defaultTargetDir);
}

async function resolveOverwriteMode({
  targetDir,
  projectDirectoryPath,
  overwriteOption,
  interactive,
}: {
  targetDir: string;
  projectDirectoryPath: string;
  overwriteOption?: boolean;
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
    handleCancel();
    return attempt.value("cancel");
  }

  const overwriteResult = await prompts.select<OverwriteMode>({
    message: infoMessages.cli.nonEmptyDirectoryPrompt(targetDir),
    options: [
      { label: infoMessages.cli.overwriteCancelLabel, value: "cancel" },
      { label: infoMessages.cli.overwriteRemoveLabel, value: "overwrite" },
      { label: infoMessages.cli.overwriteIgnoreLabel, value: "ignore" },
    ],
  });

  if (prompts.isCancel(overwriteResult) || overwriteResult === "cancel") {
    handleCancel();
    return attempt.value("cancel");
  }

  return attempt.value(overwriteResult);
}

async function resolvePackageName({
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
    message: infoMessages.cli.packageNamePrompt,
    defaultValue: suggestedName,
    placeholder: suggestedName,
    validate: (value) => {
      if (value && !isValidPackageName(value)) {
        return infoMessages.cli.invalidPackageName;
      }
      return undefined;
    },
  });

  if (prompts.isCancel(packageNameResult)) {
    handleCancel();
    return undefined;
  }

  return packageNameResult.trim().length > 0 ? packageNameResult : suggestedName;
}

async function runCreateFlow({
  directoryArg,
  cliOptions,
}: {
  directoryArg?: string;
  cliOptions: CreateCliOptions;
}): Promise<AttemptResult<void>> {
  const interactive = cliOptions.interactive ?? Boolean(process.stdin.isTTY);
  if (interactive) {
    prompts.intro(infoMessages.cli.intro);
  }

  const targetDirAttemptResult = await resolveTargetDir({
    directoryArg,
    interactive,
  });
  if (!targetDirAttemptResult.success) {
    return targetDirAttemptResult;
  }
  const targetDir = targetDirAttemptResult.value;
  if (targetDir === undefined) {
    return attempt.value(undefined);
  }

  const projectDirectoryPath = resolve(targetDir);
  const overwriteAttemptResult = await resolveOverwriteMode({
    targetDir,
    projectDirectoryPath,
    overwriteOption: cliOptions.overwrite,
    interactive,
  });
  if (!overwriteAttemptResult.success) {
    return overwriteAttemptResult;
  }
  const overwriteMode = overwriteAttemptResult.value;
  if (overwriteMode === "cancel") {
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
    prompts.log.step(infoMessages.cli.scaffoldingProject(projectDirectoryPath));
  }

  const createAttemptResult = await createProject({
    projectDirectoryPath,
    packageName,
    overwriteMode,
  });
  if (!createAttemptResult.success) {
    return createAttemptResult;
  }

  const nextStepsMessage = formatNextSteps(createAttemptResult.value);
  if (interactive) {
    prompts.outro(nextStepsMessage);
  } else {
    console.info(nextStepsMessage);
  }

  return attempt.value(undefined);
}

const program = new Command()
  .name(name)
  .description(infoMessages.cli.createDescription)
  .argument(
    commandArguments.directory,
    infoMessages.cli.directoryArgumentDescription,
  )
  .option(options.overwrite, infoMessages.cli.overwriteOptionDescription, false)
  .option(options.interactive, infoMessages.cli.interactiveOptionDescription)
  .option(
    options.noInteractive,
    infoMessages.cli.noInteractiveOptionDescription,
  )
  .action(async (directoryArg: string | undefined, cliOptions: CreateCliOptions) => {
    const flowAttemptResult = await runCreateFlow({
      directoryArg,
      cliOptions,
    });
    if (!flowAttemptResult.success) {
      console.error(flowAttemptResult.error.message);
      process.exitCode = 1;
    }
  });

const parseAttemptResult = await attempt(() => program.parseAsync());
if (!parseAttemptResult.success) {
  console.error(parseAttemptResult.error.message);
  process.exitCode = 1;
}
