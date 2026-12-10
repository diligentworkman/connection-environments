#!/usr/bin/env node

import { resolve } from "node:path";
import { startServer } from "@connection-environments/server";
import { attempt, type AttemptResult } from "@connection-environments/shared/error";
import { Command } from "commander";
import { errorMessages, infoMessages } from "#src/messages/index";
import { addExtension } from "./add-extension.js";
import {
  commandArguments,
  commands,
  maxPort,
  minPort,
  name,
  options,
  shutdownSignals,
} from "./constants.js";
import { initProject } from "./init-project.js";
import type { StartOptions } from "./types.js";

function parsePort(rawPort: string): AttemptResult<number> {
  const trimmed = rawPort.trim();
  const port = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || !Number.isInteger(port) || port < minPort || port > maxPort) {
    return attempt.error({
      message: errorMessages.cli.invalidPort(rawPort),
      cause: undefined,
    });
  }
  return attempt.value(port);
}

const program = new Command()
  .name(name)
  .description(infoMessages.cli.description);

program
  .command(commands.init)
  .description(infoMessages.cli.initDescription)
  .argument(
    commandArguments.initDirectory,
    infoMessages.cli.initDirectoryArgumentDescription,
  )
  .action(async (directory?: string) => {
    const projectDirectoryPath = resolve(directory ?? process.cwd());
    const initAttemptResult = await initProject(projectDirectoryPath);
    if (!initAttemptResult.success) {
      throw initAttemptResult.error;
    }
    console.info(infoMessages.cli.projectInitialized(initAttemptResult.value));
  });

program
  .command(commands.add)
  .description(infoMessages.cli.addDescription)
  .argument(
    commandArguments.addPackage,
    infoMessages.cli.addPackageArgumentDescription,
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
        ? infoMessages.cli.extensionAlreadyEnabled(
            addAttemptResult.value.packageName,
          )
        : infoMessages.cli.extensionAdded(addAttemptResult.value.packageName),
    );
  });

program
  .command(commands.start)
  .description(infoMessages.cli.startDescription)
  .option(options.dev, infoMessages.cli.devOptionDescription, false)
  .option(options.port, infoMessages.cli.portOptionDescription)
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
