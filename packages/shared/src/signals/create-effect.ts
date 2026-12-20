import { effectLimits, reactiveFlags } from "./constants.js";
import { errorMessages } from "./messages.js";
import {
  decrementBatchDepth,
  decrementRunDepth,
  disposeEffect,
  flush,
  getActiveSub,
  getBatchDepth,
  getIsFlushing,
  getScheduler,
  incrementBatchDepth,
  incrementCycle,
  incrementCycleCount,
  incrementRunDepth,
  link,
  resetCycleCount,
  scheduleOrQueueEffect,
  setActiveSub,
  untracked,
} from "./runtime.js";
import type {
  EffectCallback,
  EffectHandle,
  EffectNode,
  EffectOptions,
} from "./types.js";

export function createEffect(
  fn: EffectCallback,
  options?: EffectOptions,
): EffectHandle {
  const {
    name,
    deps,
    defer = false,
    timing = "sync",
    timingStrategy = "all",
  } = options ?? {};
  if (defer && !deps) {
    throw new Error(errorMessages.deferRequiresDeps);
  }
  const isAsyncUpdates =
    timing !== "sync" &&
    (timingStrategy === "subsequent" || timingStrategy === "all");
  const isAsyncFirst =
    timing !== "sync" &&
    (timingStrategy === "first" || timingStrategy === "all");
  const scheduler = isAsyncUpdates ? getScheduler(timing) : undefined;
  let isFirstRun = true;
  const wrappedFn: EffectCallback = () => {
    if (deps) {
      deps();
      if (isFirstRun) {
        isFirstRun = false;
        if (defer) {
          return;
        }
      }

      return untracked(fn);
    }
    isFirstRun = false;

    return fn();
  };
  const effectNode: EffectNode = {
    kind: "effect",
    fn: wrappedFn,
    cleanup: undefined,
    name,
    scheduler,
    scheduled: false,
    disposed: false,
    flags: reactiveFlags.watching | reactiveFlags.recursedCheck,
  };
  const prevSub = getActiveSub();
  if (prevSub !== undefined) {
    link(effectNode, prevSub, 0);
    prevSub.flags |= reactiveFlags.hasChildEffect;
  }

  function executeInitial(): void {
    if (effectNode.disposed || !effectNode.fn) {
      return;
    }
    const savedSub = setActiveSub(effectNode);
    incrementBatchDepth();
    let thrown = false;
    try {
      incrementCycle();
      incrementRunDepth();
      const cleanup = effectNode.fn();
      if (typeof cleanup === "function") {
        if (effectNode.disposed) {
          const innerSub = setActiveSub(undefined);
          try {
            cleanup();
          } finally {
            setActiveSub(innerSub);
          }
        } else {
          effectNode.cleanup = cleanup;
        }
      }
    } catch (error) {
      thrown = true;
      disposeEffect(effectNode);
      throw error;
    } finally {
      decrementRunDepth();
      setActiveSub(savedSub);
      if (!effectNode.disposed) {
        effectNode.flags &= ~reactiveFlags.recursedCheck;
      }
      decrementBatchDepth();
      if (
        !thrown &&
        !effectNode.disposed &&
        effectNode.flags & reactiveFlags.recursed
      ) {
        effectNode.flags &= ~reactiveFlags.recursed;
        if (incrementCycleCount() > effectLimits.maxCycles) {
          resetCycleCount();
          disposeEffect(effectNode);
          throw new Error(errorMessages.cycleDetected);
        }
        effectNode.flags &= ~reactiveFlags.watching;
        scheduleOrQueueEffect(effectNode);
      }
      if (getBatchDepth() === 0 && !getIsFlushing() && !thrown) {
        flush();
      }
    }
  }

  if (isAsyncFirst) {
    effectNode.scheduled = true;
    getScheduler(timing)(() => {
      effectNode.scheduled = false;
      executeInitial();
    });
  } else {
    executeInitial();
  }

  return {
    name: effectNode.name,
    dispose: disposeEffect.bind(null, effectNode),
  };
}
