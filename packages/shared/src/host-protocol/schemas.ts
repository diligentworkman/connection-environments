import { z } from "zod";

export const extensionDescriptorSchema = z.object({
  packageName: z.string().min(1),
  packageVersion: z.string().min(1),
  runtimeId: z.uuid(),
  entryUrl: z.url(),
});

export const extensionRegistryEnvelopeSchema = z.object({
  extensions: z.array(z.unknown()),
});

export const extensionRegistryResponseSchema = z.object({
  extensions: z.array(extensionDescriptorSchema),
});
