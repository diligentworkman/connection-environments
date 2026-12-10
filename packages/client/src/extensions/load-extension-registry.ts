import { attempt } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import {
  extensionDescriptorSchema,
  extensionRegistryEnvelopeSchema,
} from "@connection-environments/shared/host-protocol";
import { defineOperation } from "@connection-environments/shared/operation";
import { createHostApiClient } from "#src/host-api/index";
import { errorMessages } from "#src/messages/index";
import { supportedEntryProtocols } from "./constants.js";
import { extensionRuntimeIdSchema } from "./schemas.js";
import type {
  ExtensionRegistryLoadReport,
  LoadExtensionRegistryParameters,
} from "./types.js";
import { formatExtensionHostname } from "./utils.js";

export const loadExtensionRegistry = defineOperation(
  async ({
    input,
    dependencies,
  }: LoadExtensionRegistryParameters): Promise<
    AttemptResult<ExtensionRegistryLoadReport>
  > => {
    const registryReadAttemptResult = await attempt(
      async (): Promise<unknown> => {
        const hostApiClient = createHostApiClient({
          appOrigin: input.appOrigin,
          fetch: dependencies.fetch,
          signal: input.signal,
        });
        const response = await hostApiClient.api.extensions.$get();
        if (!response.ok) {
          throw new Error(
            errorMessages.extensions.registryHttpFailure(response.status),
          );
        }

        return await response.json();
      },
    );
    if (!registryReadAttemptResult.success) {
      return attempt.error({
        message: errorMessages.extensions.registryLoadFailure,
        cause: registryReadAttemptResult.error,
      });
    }
    const registryValidationAttemptResult =
      extensionRegistryEnvelopeSchema.safeParse(
        registryReadAttemptResult.value,
      );
    if (!registryValidationAttemptResult.success) {
      return attempt.error({
        message: errorMessages.extensions.invalidRegistryResponse,
        cause: registryValidationAttemptResult.error,
      });
    }
    const appUrl = new URL(input.appOrigin);
    const entries = registryValidationAttemptResult.data.extensions;
    const runtimeIdCounts = new Map<string, number>();
    for (const entry of entries) {
      const runtimeIdAttemptResult = extensionRuntimeIdSchema.safeParse(entry);
      if (runtimeIdAttemptResult.success) {
        const runtimeId = runtimeIdAttemptResult.data.runtimeId.toLowerCase();
        runtimeIdCounts.set(
          runtimeId,
          (runtimeIdCounts.get(runtimeId) ?? 0) + 1,
        );
      }
    }
    const report: ExtensionRegistryLoadReport = {
      extensions: [],
      failures: [],
    };
    for (const [entryIndex, entry] of entries.entries()) {
      const descriptorAttemptResult =
        extensionDescriptorSchema.safeParse(entry);
      if (!descriptorAttemptResult.success) {
        report.failures.push({
          entryIndex,
          error: new Error(
            errorMessages.extensions.invalidExtensionDescriptor(entryIndex),
            {
              cause: descriptorAttemptResult.error,
            },
          ),
        });
        continue;
      }
      const extension = descriptorAttemptResult.data;
      const runtimeId = extension.runtimeId.toLowerCase();
      if ((runtimeIdCounts.get(runtimeId) ?? 0) > 1) {
        report.failures.push({
          entryIndex,
          error: new Error(
            errorMessages.extensions.duplicateRuntimeId(runtimeId),
          ),
        });
        continue;
      }
      const entryUrl = new URL(extension.entryUrl);
      const expectedOrigin = new URL(appUrl.origin);
      expectedOrigin.hostname = formatExtensionHostname(runtimeId);
      if (
        !supportedEntryProtocols.has(entryUrl.protocol) ||
        entryUrl.origin !== expectedOrigin.origin ||
        entryUrl.origin === appUrl.origin ||
        entryUrl.username ||
        entryUrl.password
      ) {
        report.failures.push({
          entryIndex,
          error: new Error(
            errorMessages.extensions.invalidEntryUrl(extension.packageName),
          ),
        });
        continue;
      }
      report.extensions.push({ ...extension, entryUrl: entryUrl.href });
    }

    return attempt.value(report);
  },
);
