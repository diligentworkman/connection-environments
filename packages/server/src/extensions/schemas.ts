import { z } from "zod";
import { errorMessages } from "#src/messages/index";

const extensionNamesSchema = z
  .array(z.string().min(1, errorMessages.extensions.emptyExtensionName))
  .min(1, errorMessages.extensions.noEnabledExtensions)
  .refine((names) => new Set(names).size === names.length, {
    error: errorMessages.extensions.duplicateExtensions,
  });

export const extensionPackageSchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  "connection-environments": z.object({
    extension: z.object({
      manifestVersion: z.literal(1),
      entry: z
        .string()
        .startsWith("./", errorMessages.extensions.extensionEntryNotRelative),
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
