export const errorMessages = {
  invalidPackageManifest: (manifestPath: string) =>
    `Could not parse package.json at ${manifestPath}.`,
  directoryCheckFailed: (directoryPath: string) =>
    `Could not inspect target directory at ${directoryPath}.`,
  directoryEmptyFailed: (directoryPath: string) =>
    `Could not clean target directory at ${directoryPath}.`,
  nonEmptyDirectory: (targetDir: string) =>
    `${targetDir === "." ? "Current directory" : `Target directory "${targetDir}"`} is not empty. Pass --overwrite to remove existing files.`,
};

export const infoMessages = {
  intro: "create-connection-environment",
  createDescription: "Create a new Connection Environments project",
  directoryArgumentDescription: "Directory to initialize",
  overwriteOptionDescription:
    "Remove existing files if target directory is not empty",
  interactiveOptionDescription: "Force interactive prompts",
  noInteractiveOptionDescription: "Skip interactive prompts and use defaults",
  projectNamePrompt: "Project name:",
  invalidProjectName: "Invalid project name",
  nonEmptyDirectoryPrompt: (targetDir: string) =>
    `${targetDir === "." ? "Current directory" : `Target directory "${targetDir}"`} is not empty. Please choose how to proceed:`,
  overwriteCancelLabel: "Cancel operation",
  overwriteRemoveLabel: "Remove existing files and continue",
  overwriteIgnoreLabel: "Ignore files and continue",
  packageNamePrompt: "Package name:",
  invalidPackageName: "Invalid package.json name",
  operationCancelled: "Operation cancelled",
  scaffoldingProject: (projectDirectoryPath: string) =>
    `Scaffolding project in ${projectDirectoryPath}...`,
  nextSteps: ({
    relativeDirectory,
    installCommand,
    addExtensionCommand,
    startCommand,
  }: {
    relativeDirectory?: string;
    installCommand: string;
    addExtensionCommand: string;
    startCommand: string;
  }) => {
    const lines = ["Done. Now run:", ""];
    if (relativeDirectory) {
      const formattedDirectory = relativeDirectory.includes(" ")
        ? `"${relativeDirectory}"`
        : relativeDirectory;
      lines.push(`  cd ${formattedDirectory}`);
    }
    lines.push(`  ${installCommand}`);
    lines.push(`  ${addExtensionCommand}`);
    lines.push(`  ${startCommand}`);
    return lines.join("\n");
  },
};
