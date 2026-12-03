import type { z } from "zod";
import type { createHostApi } from "./create-host-api.js";
import type {
  extensionDescriptorSchema,
  extensionRegistryResponseSchema,
} from "./schemas.js";

export type ExtensionDescriptor = z.infer<typeof extensionDescriptorSchema>;
export type ExtensionRegistryResponse = z.infer<
  typeof extensionRegistryResponseSchema
>;

export type CreateHostApiParameters = {
  listExtensions: (appOrigin: string) => ExtensionDescriptor[];
};

export type HostApi = ReturnType<typeof createHostApi>;
