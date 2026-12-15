import { z } from "zod";
import { errorMessages } from "./messages.js";

const extensionNamesSchema = z
  .array(z.string().min(1, errorMessages.emptyExtensionName))
  .min(1, errorMessages.noEnabledExtensions)
  .refine((names) => new Set(names).size === names.length, {
    error: errorMessages.duplicateExtensions,
  });

export const extensionPackageSchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  "connection-environments": z.object({
    extension: z.object({
      manifestVersion: z.literal(1),
      entry: z
        .string()
        .startsWith("./", errorMessages.extensionEntryNotRelative),
    }),
  }),
});

export const environmentPackageSchema = z.object({
  "connection-environments": z.object({
    environment: z.object({
      extensions: extensionNamesSchema,
    }),
  }),
});
