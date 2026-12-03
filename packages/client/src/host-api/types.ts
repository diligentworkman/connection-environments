export type CreateHostApiClientParameters = {
  appOrigin: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
};
