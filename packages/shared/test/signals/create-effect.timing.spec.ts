import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createState } from "#src/signals/create-state";

describe("createEffect timing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("runs synchronously when timing is sync", () => {
    const callback = vi.fn();
    createEffect(callback, { timing: "sync" });
    expect(callback).toHaveBeenCalledTimes(1);
  });
  it("supports explicit deps tracking", () => {
    const state = createState(1);
    const callback = vi.fn();
    createEffect(callback, { deps: () => state.get(), timing: "sync" });
    expect(callback).toHaveBeenCalledTimes(1);
    state.set(2);
    expect(callback).toHaveBeenCalledTimes(2);
  });
  it("supports deferring initial execution with deps", () => {
    const state = createState(1);
    const callback = vi.fn();
    createEffect(callback, {
      deps: () => state.get(),
      timing: "sync",
      defer: true,
    });
    expect(callback).toHaveBeenCalledTimes(0);
    state.set(2);
    expect(callback).toHaveBeenCalledTimes(1);
  });
  it("supports microtask timing", async () => {
    const state = createState(1);
    const callback = vi.fn();
    createEffect(callback, {
      deps: () => state.get(),
      timing: "micro",
      timingStrategy: "all",
    });
    expect(callback).toHaveBeenCalledTimes(0);
    await vi.runAllTicks();
    expect(callback).toHaveBeenCalledTimes(1);
    state.set(2);
    expect(callback).toHaveBeenCalledTimes(1);
    await vi.runAllTicks();
    expect(callback).toHaveBeenCalledTimes(2);
  });
  it("supports macrotask timing", () => {
    const state = createState(1);
    const callback = vi.fn();
    createEffect(callback, {
      deps: () => state.get(),
      timing: "macro",
      timingStrategy: "all",
    });
    expect(callback).toHaveBeenCalledTimes(0);
    vi.runAllTimers();
    expect(callback).toHaveBeenCalledTimes(1);
    state.set(2);
    expect(callback).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    expect(callback).toHaveBeenCalledTimes(2);
  });
  it("supports first and subsequent timing strategies", async () => {
    const callbackFirst = vi.fn();
    const stateFirst = createState(1);
    createEffect(callbackFirst, {
      deps: () => stateFirst.get(),
      timing: "micro",
      timingStrategy: "first",
    });
    expect(callbackFirst).toHaveBeenCalledTimes(0);
    await vi.runAllTicks();
    expect(callbackFirst).toHaveBeenCalledTimes(1);
    stateFirst.set(2);
    expect(callbackFirst).toHaveBeenCalledTimes(2);
    const callbackSub = vi.fn();
    const stateSub = createState(1);
    createEffect(callbackSub, {
      deps: () => stateSub.get(),
      timing: "micro",
      timingStrategy: "subsequent",
    });
    expect(callbackSub).toHaveBeenCalledTimes(1);
    stateSub.set(2);
    expect(callbackSub).toHaveBeenCalledTimes(1);
    await vi.runAllTicks();
    expect(callbackSub).toHaveBeenCalledTimes(2);
  });
  it("runs cleanup functions when used with deps", () => {
    const state = createState(1);
    const cleanup = vi.fn();
    const callback = vi.fn(() => cleanup);
    const { dispose } = createEffect(callback, {
      deps: () => state.get(),
      timing: "sync",
    });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(cleanup).toHaveBeenCalledTimes(0);
    state.set(2);
    expect(callback).toHaveBeenCalledTimes(2);
    expect(cleanup).toHaveBeenCalledTimes(1);
    dispose();
    expect(cleanup).toHaveBeenCalledTimes(2);
  });
  it("exposes optional effect name", () => {
    const handle = createEffect(() => {}, { name: "test-effect" });
    expect(handle.name).toBe("test-effect");
  });
  it("skips queued async callback if disposed before task fires", async () => {
    const microState = createState(1);
    const microCallback = vi.fn();
    const microHandle = createEffect(microCallback, {
      deps: () => microState.get(),
      timing: "micro",
      timingStrategy: "subsequent",
    });
    expect(microCallback).toHaveBeenCalledTimes(1);
    microState.set(2);
    microHandle.dispose();
    await vi.runAllTicks();
    expect(microCallback).toHaveBeenCalledTimes(1);
    const macroState = createState(1);
    const macroCallback = vi.fn();
    const macroHandle = createEffect(macroCallback, {
      deps: () => macroState.get(),
      timing: "macro",
      timingStrategy: "all",
    });
    macroHandle.dispose();
    vi.runAllTimers();
    expect(macroCallback).not.toHaveBeenCalled();
  });
});
