export type AttemptSuccess<T> = {
  success: true;
  value: T;
  error: undefined;
};

export type AttemptFailure = {
  success: false;
  value: undefined;
  error: Error;
};

export type AttemptResult<T> = AttemptSuccess<T> | AttemptFailure;

export type AttemptErrorParameters = {
  message: string;
  cause: unknown;
};

export type IsErrorWithCodeParameters = {
  error: unknown;
  code: string;
};
