import type {
  AttemptErrorParameters,
  AttemptFailure,
  AttemptResult,
  AttemptSuccess,
  IsErrorWithCodeParameters,
} from "./types.js";

function attemptValue<T>(value: T): AttemptSuccess<T> {
  return { success: true, value, error: undefined };
}

function normalizeError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  let message = "Unknown error";
  try {
    message =
      typeof value === "string"
        ? value
        : (JSON.stringify(value) ?? String(value));
  } catch {}

  return new Error(message, { cause: value });
}

function attemptError(error: AttemptErrorParameters): AttemptFailure {
  return {
    success: false,
    value: undefined,
    error: new Error(error.message, { cause: error.cause }),
  };
}

function attemptErrorInternal(error: unknown): AttemptFailure {
  return { success: false, value: undefined, error: normalizeError(error) };
}

async function runAttempt<T>(
  operation: () => Promise<T>,
): Promise<AttemptResult<T>> {
  try {
    return attemptValue(await operation());
  } catch (error) {
    return attemptErrorInternal(error);
  }
}

function runSynchronousAttempt<T>(
  operation: () => T &
    ([Extract<T, PromiseLike<unknown>>] extends [never] ? unknown : never),
): AttemptResult<T> {
  try {
    return attemptValue(operation());
  } catch (error) {
    return attemptErrorInternal(error);
  }
}

export const attempt = Object.assign(runAttempt, {
  value: attemptValue,
  error: attemptError,
  sync: runSynchronousAttempt,
});

export function isErrorWithCode({
  error,
  code,
}: IsErrorWithCodeParameters) {
  return error instanceof Error && "code" in error && error.code === code;
}
