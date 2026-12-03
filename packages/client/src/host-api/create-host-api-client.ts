import type { HostApi } from "@connection-environments/shared/host-protocol";
import { hc } from "hono/client";
import type { CreateHostApiClientParameters } from "./types.js";

export function createHostApiClient({
  appOrigin,
  fetch,
  signal,
}: CreateHostApiClientParameters) {
  return hc<HostApi>(appOrigin, {
    fetch,
    init: {
      redirect: "error",
      signal,
    },
  });
}
