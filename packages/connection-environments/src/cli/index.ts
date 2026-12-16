#!/usr/bin/env node

import { startServer } from "@connection-environments/server";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { Command } from "commander";
import { errorMessages, infoMessages } from "./messages.js";
import { addExtension } from "./add-extension.js";
import {
  commandArguments,
  commands,
  name,
  options,
  portRange,
  shutdownSignals,
} from "./constants.js";
import type { StartOptions } from "./types.js";

function parsePort(rawPort: string): AttemptResult<number> {
  const trimmed = rawPort.trim();
  const port = Number(trimmed);
  if (
    !/^\d+$/.test(trimmed) ||
    !Number.isInteger(port) ||
    port < portRange.min ||
    port > portRange.max
  ) {
    return attempt.error({
      message: errorMessages.invalidPort(rawPort),
      cause: undefined,
    });
  }
  return attempt.value(port);
}

const program = new Command()
  .name(name)
  .description(infoMessages.description);

program
  .command(commands.add)
  .description(infoMessages.addDescription)
  .argument(
    commandArguments.addPackage,
    infoMessages.addPackageArgumentDescription,
  )
  .action(async (packageSpecifier: string) => {
    const addAttemptResult = await addExtension({
      packageSpecifier,
      projectDirectoryPath: process.cwd(),
    });
    if (!addAttemptResult.success) {
      throw addAttemptResult.error;
    }
    console.info(
      addAttemptResult.value.alreadyEnabled
        ? infoMessages.extensionAlreadyEnabled(
            addAttemptResult.value.packageName,
          )
        : infoMessages.extensionAdded(addAttemptResult.value.packageName),
    );
  });

program
  .command(commands.start)
  .description(infoMessages.startDescription)
  .option(options.dev, infoMessages.devOptionDescription, false)
  .option(options.port, infoMessages.portOptionDescription)
  .action(async (startOptions: StartOptions) => {
    let port: number | undefined;
    if (startOptions.port !== undefined) {
      const portAttemptResult = parsePort(startOptions.port);
      if (!portAttemptResult.success) {
        throw portAttemptResult.error;
      }
      port = portAttemptResult.value;
    }

    const server = await startServer({
      developmentReload: startOptions.dev,
      port,
    });
    const shutdown = () => {
      if ("closeAllConnections" in server) {
        server.closeAllConnections();
      }
      server.close((error) => {
        if (error) {
          console.error(error);
          process.exitCode = 1;
        }
      });
    };
    for (const signal of shutdownSignals) {
      process.once(signal, shutdown);
    }
  });

const parseAttemptResult = await attempt(() => program.parseAsync());
if (!parseAttemptResult.success) {
  console.error(parseAttemptResult.error.message);
  process.exitCode = 1;
}
