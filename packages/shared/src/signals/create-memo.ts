import { reactiveFlags } from "./constants.js";
import { createEffect } from "./create-effect.js";
import { errorMessages } from "./messages.js";
import {
  checkDirty,
  getActiveSub,
  getCycle,
  link,
  setActiveSub,
  shallowPropagate,
  untracked,
  updateMemo,
} from "./runtime.js";
import type { MemoNode, MemoSignal, SignalOptions } from "./types.js";

export function createMemo<T>(
  getter: (previousValue?: T) => T,
  options?: SignalOptions,
): MemoSignal<T> {
  const node: MemoNode<T> = {
    kind: "memo",
    value: undefined,
    hasValue: false,
    hasError: false,
    error: undefined,
    getter,
    flags: reactiveFlags.none,
    name: options?.name,
    watched: options?.watched,
    unwatched: options?.unwatched,
  };

  function get(): T {
    const flags = node.flags;
    if (flags & reactiveFlags.recursedCheck) {
      throw new Error(errorMessages.cycleDetected);
    }
    if (
      flags & reactiveFlags.dirty ||
      (flags & reactiveFlags.pending &&
        (checkDirty(node.deps!, node) ||
          ((node.flags = flags & ~reactiveFlags.pending), false)))
    ) {
      if (updateMemo(node) && node.subs !== undefined) {
        shallowPropagate(node.subs);
      }
    } else if (flags === reactiveFlags.none) {
      node.flags = reactiveFlags.mutable | reactiveFlags.recursedCheck;
      const prevSub = setActiveSub(node);
      let succeeded = false;
      try {
        node.value = node.getter();
        node.hasValue = true;
        node.hasError = false;
        node.error = undefined;
        succeeded = true;
      } catch (error) {
        node.hasError = true;
        node.error = error;
        node.hasValue = false;
        node.value = undefined;
        succeeded = true;
      } finally {
        setActiveSub(prevSub);
        if (succeeded) {
          node.flags &= ~reactiveFlags.recursedCheck;
          if (node.flags & reactiveFlags.recursed) {
            node.flags =
              (node.flags & ~reactiveFlags.recursed) | reactiveFlags.dirty;
            if (prevSub !== undefined) {
              prevSub.flags |= reactiveFlags.recursed | reactiveFlags.pending;
            }
          }
        } else {
          node.flags = reactiveFlags.none;
        }
      }
    }
    const activeSub = getActiveSub();
    if (activeSub !== undefined) {
      link(node, activeSub, getCycle());
    }
    if (node.hasError) {
      throw node.error;
    }

    return node.value as T;
  }

  function peek(): T {
    return untracked(get);
  }

  function subscribe(listener: (value: T) => void): () => void {
    const handle = createEffect(() => {
      const value = get();
      untracked(() => {
        listener(value);
      });
    });

    return handle.dispose;
  }

  return {
    name: node.name,
    get,
    peek,
    subscribe,
    get value() {
      return get();
    },
  };
}
