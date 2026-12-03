import { extensionDescriptorSchema } from "@connection-environments/shared/host-protocol";

export const extensionRuntimeIdSchema = extensionDescriptorSchema.pick({
  runtimeId: true,
});
