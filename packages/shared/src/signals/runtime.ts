import { effectLimits, reactiveFlags } from "./constants.js";
import { errorMessages } from "./messages.js";
import { createReactiveSystem } from "./system.js";
import type {
  EffectNode,
  EffectScopeNode,
  EffectTiming,
  InternalReactiveNode,
  MemoNode,
  ReactiveNode,
  StateNode,
} from "./types.js";

let cycle = 0;
let cycleCount = 0;
let runDepth = 0;
let batchDepth = 0;
let notifyIndex = 0;
let queuedLength = 0;
let activeSub: ReactiveNode | undefined;
let isFlushing = false;

const queued: Array<EffectNode | undefined> = [];

export function getCycle(): number {
  return cycle;
}

export function incrementCycle(): void {
  cycle += 1;
}

export function getRunDepth(): number {
  return runDepth;
}

export function incrementRunDepth(): void {
  runDepth += 1;
}

export function decrementRunDepth(): void {
  runDepth -= 1;
}

export function getBatchDepth(): number {
  return batchDepth;
}

export function incrementBatchDepth(): void {
  batchDepth += 1;
}

export function decrementBatchDepth(): void {
  batchDepth -= 1;
}

export function getActiveSub(): ReactiveNode | undefined {
  return activeSub;
}

export function setActiveSub(sub: ReactiveNode | undefined): ReactiveNode | undefined {
  const prevSub = activeSub;
  activeSub = sub;

  return prevSub;
}

export function getIsFlushing(): boolean {
  return isFlushing;
}

export function incrementCycleCount(): number {
  cycleCount += 1;

  return cycleCount;
}

export function resetCycleCount(): void {
  cycleCount = 0;
}

export function getScheduler(timing: EffectTiming): (callback: () => void) => void {
  if (timing === "micro") {
    return queueMicrotask;
  }
  if (timing === "macro") {
    return (callback) => {
      setTimeout(callback, 0);
    };
  }

  return (callback) => {
    callback();
  };
}

function disposeAllDepsInReverse(sub: ReactiveNode): void {
  let currentLink = sub.depsTail;
  while (currentLink !== undefined) {
    const prev = currentLink.prevDep;
    unlink(currentLink, sub);
    currentLink = prev;
  }
}

export function purgeDeps(sub: ReactiveNode): void {
  const depsTail = sub.depsTail;
  let dep = depsTail !== undefined ? depsTail.nextDep : sub.deps;
  while (dep !== undefined) {
    dep = unlink(dep, sub);
  }
}

function disposeChildEffects(parent: ReactiveNode): void {
  let currentLink = parent.depsTail;
  while (currentLink !== undefined) {
    const prev = currentLink.prevDep;
    const dep = currentLink.dep as InternalReactiveNode;
    if (dep.kind === "effect" || dep.kind === "scope") {
      unlink(currentLink, parent);
    }
    currentLink = prev;
  }
}

export function updateState(node: StateNode<unknown>): boolean {
  node.flags = reactiveFlags.mutable;
  if (node.syncedVersion !== node.version) {
    node.currentValue = node.pendingValue;
    node.syncedVersion = node.version;

    return true;
  }

  return false;
}

export function updateMemo<T>(node: MemoNode<T>): boolean {
  if (node.flags & reactiveFlags.hasChildEffect) {
    disposeChildEffects(node);
  }
  node.depsTail = undefined;
  node.flags = reactiveFlags.mutable | reactiveFlags.recursedCheck;
  const prevSub = activeSub;
  activeSub = node;
  let succeeded = false;
  try {
    cycle += 1;
    const hadValue = node.hasValue;
    const hadError = node.hasError;
    const oldValue = node.value;
    const nextValue = node.getter(oldValue);
    node.value = nextValue;
    node.hasValue = true;
    node.hasError = false;
    node.error = undefined;
    succeeded = true;

    return !hadValue || hadError || oldValue !== nextValue;
  } catch (error) {
    node.hasError = true;
    node.error = error;
    node.hasValue = false;
    node.value = undefined;
    succeeded = true;

    return true;
  } finally {
    activeSub = prevSub;
    if (succeeded) {
      node.flags &= ~reactiveFlags.recursedCheck;
      if (node.flags & reactiveFlags.recursed) {
        node.flags = (node.flags & ~reactiveFlags.recursed) | reactiveFlags.dirty;
        if (prevSub !== undefined) {
          prevSub.flags |= reactiveFlags.recursed | reactiveFlags.pending;
        }
      }
    } else {
      node.flags = reactiveFlags.mutable | reactiveFlags.dirty;
    }
    purgeDeps(node);
  }
}

function runCleanup(effectNode: EffectNode): void {
  const cleanup = effectNode.cleanup;
  if (!cleanup) {
    return;
  }
  effectNode.cleanup = undefined;
  const prevSub = activeSub;
  activeSub = undefined;
  batchDepth += 1;
  try {
    cleanup();
  } finally {
    activeSub = prevSub;
    batchDepth -= 1;
    if (batchDepth === 0) {
      flush();
    }
  }
}

export function disposeScope(scopeNode: EffectScopeNode): void {
  if (scopeNode.disposed) {
    return;
  }
  scopeNode.disposed = true;
  scopeNode.flags = reactiveFlags.none;
  disposeAllDepsInReverse(scopeNode);
  const sub = scopeNode.subs;
  if (sub !== undefined) {
    unlink(sub);
  }
}

export function disposeEffect(effectNode: EffectNode): void {
  if (effectNode.disposed) {
    return;
  }
  effectNode.disposed = true;
  effectNode.flags = reactiveFlags.none;
  effectNode.fn = undefined;
  effectNode.scheduler = undefined;
  disposeAllDepsInReverse(effectNode);
  const sub = effectNode.subs;
  if (sub !== undefined) {
    unlink(sub);
  }
  runCleanup(effectNode);
}

export function scheduleOrQueueEffect(effectNode: EffectNode): void {
  const scheduler = effectNode.scheduler;
  if (!scheduler) {
    queued[queuedLength++] = effectNode;

    return;
  }
  if (effectNode.scheduled || effectNode.disposed) {
    return;
  }
  effectNode.scheduled = true;
  scheduler(() => {
    effectNode.scheduled = false;
    if (effectNode.disposed) {
      return;
    }
    runEffect(effectNode);
  });
}

export const { link, unlink, propagate, checkDirty, shallowPropagate } =
  createReactiveSystem({
    update(node) {
      const internalNode = node as InternalReactiveNode;
      if (internalNode.kind === "memo") {
        return updateMemo(internalNode);
      }
      if (internalNode.kind === "state") {
        return updateState(internalNode);
      }
      internalNode.flags = reactiveFlags.mutable;

      return true;
    },
    notify(node) {
      let currentEffect: EffectNode | undefined = node as EffectNode;
      const syncEffects: EffectNode[] = [];
      while (currentEffect !== undefined) {
        currentEffect.flags &= ~reactiveFlags.watching;
        if (currentEffect.scheduler) {
          scheduleOrQueueEffect(currentEffect);
        } else {
          syncEffects.push(currentEffect);
        }
        const nextSub = currentEffect.subs?.sub as
          | InternalReactiveNode
          | undefined;
        if (
          nextSub === undefined ||
          nextSub.kind !== "effect" ||
          !(nextSub.flags & reactiveFlags.watching)
        ) {
          break;
        }
        currentEffect = nextSub;
      }
      for (let index = syncEffects.length - 1; index >= 0; index -= 1) {
        queued[queuedLength++] = syncEffects[index];
      }
    },
    watched(node) {
      const internalNode = node as InternalReactiveNode;
      if (internalNode.kind === "state" || internalNode.kind === "memo") {
        internalNode.watched?.();
      }
    },
    unwatched(node) {
      const internalNode = node as InternalReactiveNode;
      if (internalNode.kind === "memo") {
        internalNode.unwatched?.();
        if (internalNode.depsTail !== undefined) {
          internalNode.flags = reactiveFlags.mutable | reactiveFlags.dirty;
          disposeAllDepsInReverse(internalNode);
        }

        return;
      }
      if (internalNode.kind === "state") {
        internalNode.unwatched?.();

        return;
      }
      if (internalNode.kind === "effect") {
        disposeEffect(internalNode);

        return;
      }
      disposeScope(internalNode);
    },
  });

export function runEffect(effectNode: EffectNode): void {
  if (effectNode.disposed || !effectNode.fn) {
    return;
  }
  const flags = effectNode.flags;
  if (
    flags & reactiveFlags.dirty ||
    (flags & reactiveFlags.pending && checkDirty(effectNode.deps!, effectNode))
  ) {
    if (flags & reactiveFlags.hasChildEffect) {
      disposeChildEffects(effectNode);
    }
    if (effectNode.cleanup) {
      runCleanup(effectNode);
      if (effectNode.disposed || effectNode.flags === reactiveFlags.none) {
        return;
      }
    }
    effectNode.depsTail = undefined;
    effectNode.flags = reactiveFlags.watching | reactiveFlags.recursedCheck;
    const prevSub = activeSub;
    activeSub = effectNode;
    batchDepth += 1;
    let thrown = false;
    try {
      cycle += 1;
      runDepth += 1;
      const cleanup = effectNode.fn();
      if (typeof cleanup === "function") {
        if (effectNode.disposed) {
          const savedSub = activeSub;
          activeSub = undefined;
          try {
            cleanup();
          } finally {
            activeSub = savedSub;
          }
        } else {
          effectNode.cleanup = cleanup;
        }
      }
    } catch (error) {
      thrown = true;
      throw error;
    } finally {
      runDepth -= 1;
      activeSub = prevSub;
      if (!effectNode.disposed) {
        effectNode.flags &= ~reactiveFlags.recursedCheck;
      }
      purgeDeps(effectNode);
      batchDepth -= 1;
      if (
        !thrown &&
        !effectNode.disposed &&
        effectNode.flags & reactiveFlags.recursed
      ) {
        effectNode.flags &= ~reactiveFlags.recursed;
        cycleCount += 1;
        if (cycleCount > effectLimits.maxCycles) {
          cycleCount = 0;
          disposeEffect(effectNode);
          throw new Error(errorMessages.cycleDetected);
        }
        effectNode.flags &= ~reactiveFlags.watching;
        scheduleOrQueueEffect(effectNode);
      }
      if (batchDepth === 0 && !isFlushing && !thrown) {
        flush();
      }
    }
  } else if (effectNode.deps !== undefined) {
    effectNode.flags =
      reactiveFlags.watching | (flags & reactiveFlags.hasChildEffect);
  }
}

export function flush(): void {
  if (isFlushing) {
    return;
  }
  isFlushing = true;
  let hasError = false;
  let firstError: unknown;
  try {
    while (notifyIndex < queuedLength) {
      const effectNode = queued[notifyIndex];
      queued[notifyIndex] = undefined;
      notifyIndex += 1;
      if (effectNode !== undefined) {
        try {
          runEffect(effectNode);
        } catch (error) {
          if (!hasError) {
            hasError = true;
            firstError = error;
          }
        }
      }
    }
  } finally {
    notifyIndex = 0;
    queuedLength = 0;
    cycleCount = 0;
    isFlushing = false;
  }
  if (hasError) {
    throw firstError;
  }
}

export function untracked<T>(fn: () => T): T {
  const prevSub = activeSub;
  activeSub = undefined;
  try {
    return fn();
  } finally {
    activeSub = prevSub;
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth += 1;
  try {
    return fn();
  } finally {
    batchDepth -= 1;
    if (batchDepth === 0) {
      flush();
    }
  }
}
