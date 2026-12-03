import { z } from "zod";
import { extensions } from "#src/messages/errors";

const extensionNamesSchema = z
  .array(z.string().min(1, extensions.emptyExtensionName))
  .min(1, extensions.noEnabledExtensions)
  .refine((names) => new Set(names).size === names.length, {
    error: extensions.duplicateExtensions,
  });

export const extensionPackageSchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  "connection-environments": z.object({
    extension: z.object({
      manifestVersion: z.literal(1),
      entry: z.string().startsWith("./", extensions.extensionEntryNotRelative),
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
