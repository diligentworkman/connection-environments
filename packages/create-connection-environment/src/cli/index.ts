#!/usr/bin/env node

import { attempt } from "@connection-environments/shared/error";
import { Command } from "commander";
import { commandArguments, name, options } from "./constants.js";
import { infoMessages } from "./messages.js";
import { runCreateFlow } from "./run-create.js";
import type { CreateCliOptions } from "./types.js";

const program = new Command()
  .name(name)
  .description(infoMessages.createDescription)
  .argument(
    commandArguments.directory,
    infoMessages.directoryArgumentDescription,
  )
  .option(options.overwrite, infoMessages.overwriteOptionDescription, false)
  .option(options.interactive, infoMessages.interactiveOptionDescription)
  .option(
    options.noInteractive,
    infoMessages.noInteractiveOptionDescription,
  )
  .action(
    async (
      directoryArg: string | undefined,
      cliOptions: CreateCliOptions,
      command: Command,
    ) => {
      const interactive =
        command.getOptionValueSource("interactive") === "cli"
          ? Boolean(cliOptions.interactive)
          : Boolean(process.stdin.isTTY);
      const flowAttemptResult = await runCreateFlow({
        directoryArg,
        interactive,
        overwrite: Boolean(cliOptions.overwrite),
      });
      if (!flowAttemptResult.success) {
        if (!interactive) {
          console.error(flowAttemptResult.error.message);
        }
        process.exitCode = 1;
      }
    },
  );

const parseAttemptResult = await attempt(() => program.parseAsync());
if (!parseAttemptResult.success) {
  console.error(parseAttemptResult.error.message);
  process.exitCode = 1;
}
