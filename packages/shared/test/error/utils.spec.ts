import { describe, expect, it } from "vitest";
import { attempt, isErrorWithCode } from "#src/error/index";

describe("attempt", () => {
  it("returns resolved value without an error", async () => {
    const value = { nodeId: "node-1" };
    const operationAttemptResult = await attempt(async () => value);
    expect(operationAttemptResult).toEqual({ success: true, value, error: undefined });
    expect(operationAttemptResult.value).toBe(value);
  });
  it("preserves rejected Error and its existing cause", async () => {
    const cause = new Error("Disk unavailable");
    const error = new Error("Could not read configuration", { cause });
    const operationAttemptResult = await attempt(async () => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.value).toBeUndefined();
    expect(operationAttemptResult.error).toBe(error);
    expect(operationAttemptResult.error?.cause).toBe(cause);
  });
  it("normalizes rejected non-Error while preserving its cause", async () => {
    const error = { code: "UNAVAILABLE" };
    const operationAttemptResult = await attempt(async () => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.error).toBeInstanceOf(Error);
    expect(operationAttemptResult.error?.message).toBe('{"code":"UNAVAILABLE"}');
    expect(operationAttemptResult.error?.cause).toBe(error);
  });
  it("captures callback failure before a Promise is returned", async () => {
    const error = new Error("Could not start operation");
    const operationAttemptResult = await attempt((): Promise<never> => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.error).toBe(error);
  });
});

describe("attempt.value", () => {
  it("returns successful result preserving supplied value", () => {
    const value = { nodeId: "node-1" };
    const operationAttemptResult = attempt.value(value);
    expect(operationAttemptResult).toEqual({ success: true, value, error: undefined });
    expect(operationAttemptResult.value).toBe(value);
  });
  it("treats undefined as a successful value", () => {
    expect(attempt.value(undefined)).toEqual({
      success: true,
      value: undefined,
      error: undefined,
    });
  });
});

describe("attempt.error", () => {
  it("adds contextual message without losing existing cause chain", () => {
    const original = new Error("Disk unavailable");
    const cause = new Error("Could not read file", { cause: original });
    const operationAttemptResult = attempt.error({
      message: "Could not load environment",
      cause,
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.value).toBeUndefined();
    expect(operationAttemptResult.error).toBeInstanceOf(Error);
    expect(operationAttemptResult.error.message).toBe("Could not load environment");
    expect(operationAttemptResult.error).not.toBe(cause);
    expect(operationAttemptResult.error.cause).toBe(cause);
    expect(cause.cause).toBe(original);
  });
  it("preserves non-Error cause without replacing contextual message", () => {
    const cause = { code: "UNAVAILABLE" };
    const operationAttemptResult = attempt.error({
      message: "Could not load environment",
      cause,
    });
    expect(operationAttemptResult.error.message).toBe("Could not load environment");
    expect(operationAttemptResult.error.cause).toBe(cause);
  });
});

describe("isErrorWithCode", () => {
  it("matches code on Error instance", () => {
    const error = Object.assign(new Error("File missing"), { code: "ENOENT" });
    expect(isErrorWithCode({ error, code: "ENOENT" })).toBe(true);
  });
  it("rejects different code", () => {
    const error = Object.assign(new Error("Permission denied"), {
      code: "EACCES",
    });
    expect(isErrorWithCode({ error, code: "ENOENT" })).toBe(false);
  });
  it("rejects Error without code", () => {
    expect(
      isErrorWithCode({ error: new Error("Failure"), code: "ENOENT" }),
    ).toBe(false);
  });
  it.each([{ code: "ENOENT" }, null, undefined, "ENOENT", 42])(
    "rejects non-Error value %j",
    (error) => {
      expect(isErrorWithCode({ error, code: "ENOENT" })).toBe(false);
    },
  );
});

describe("attempt.sync", () => {
  it("returns successful value without an error", () => {
    const value = { nodeId: "node-1" };
    const operationAttemptResult = attempt.sync(() => value);
    expect(operationAttemptResult).toEqual({ success: true, value, error: undefined });
    expect(operationAttemptResult.value).toBe(value);
  });
  it("preserves thrown Error and its existing cause", () => {
    const cause = new Error("Disk unavailable");
    const error = new Error("Could not read configuration", { cause });
    const operationAttemptResult = attempt.sync(() => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.value).toBeUndefined();
    expect(operationAttemptResult.error).toBe(error);
    expect(operationAttemptResult.error?.cause).toBe(cause);
  });
  it("uses thrown string as message and preserves it as cause", () => {
    const operationAttemptResult = attempt.sync(() => {
      throw "Configuration unavailable";
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.error).toBeInstanceOf(Error);
    expect(operationAttemptResult.error?.message).toBe("Configuration unavailable");
    expect(operationAttemptResult.error?.cause).toBe("Configuration unavailable");
  });
  it("stringifies thrown object while preserving original object as cause", () => {
    const error = { code: "UNAVAILABLE" };
    const operationAttemptResult = attempt.sync(() => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.error?.message).toBe('{"code":"UNAVAILABLE"}');
    expect(operationAttemptResult.error?.cause).toBe(error);
  });
  it("falls back safely when thrown object contains circular references", () => {
    const error: { self?: unknown } = {};
    error.self = error;
    const operationAttemptResult = attempt.sync(() => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.error?.message).toBe("Unknown error");
    expect(operationAttemptResult.error?.cause).toBe(error);
  });
  it("preserves original failure when custom serialization throws", () => {
    const error = {
      toJSON() {
        throw new Error("Serialization failed");
      },
    };
    const operationAttemptResult = attempt.sync(() => {
      throw error;
    });
    expect(operationAttemptResult.success).toBe(false);
    expect(operationAttemptResult.error?.message).toBe("Unknown error");
    expect(operationAttemptResult.error?.cause).toBe(error);
  });
});
