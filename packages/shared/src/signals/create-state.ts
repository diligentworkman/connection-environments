import { reactiveFlags } from "./constants.js";
import { createEffect } from "./create-effect.js";
import {
  flush,
  getActiveSub,
  getBatchDepth,
  getCycle,
  getRunDepth,
  link,
  propagate,
  shallowPropagate,
  untracked,
  updateState,
} from "./runtime.js";
import type { SignalOptions, StateNode, StateSignal } from "./types.js";

export function createState<T>(
  value: T,
  options?: SignalOptions,
): StateSignal<T>;
export function createState<T = undefined>(
  value?: T,
  options?: SignalOptions,
): StateSignal<T | undefined>;
export function createState<T>(
  initialValue?: T,
  options?: SignalOptions,
): StateSignal<T> {
  const node: StateNode<T> = {
    kind: "state",
    currentValue: initialValue as T,
    pendingValue: initialValue as T,
    version: 0,
    syncedVersion: 0,
    flags: reactiveFlags.mutable,
    name: options?.name,
    watched: options?.watched,
    unwatched: options?.unwatched,
  };
  function get(): T {
    if (node.flags & reactiveFlags.dirty) {
      if (updateState(node) && node.subs !== undefined) {
        shallowPropagate(node.subs);
      }
    }
    const activeSub = getActiveSub();
    if (activeSub !== undefined) {
      link(node, activeSub, getCycle());
    }

    return node.currentValue;
  }
  function set(nextValue: T): void {
    if (node.pendingValue === nextValue) {
      return;
    }
    node.pendingValue = nextValue;
    node.version += 1;
    node.flags = reactiveFlags.mutable | reactiveFlags.dirty;
    if (node.subs !== undefined) {
      propagate(node.subs, getRunDepth() > 0);
      if (getBatchDepth() === 0) {
        flush();
      }
    }
  }
  function mutate(fn: () => void): void {
    fn();
    node.version += 1;
    node.flags = reactiveFlags.mutable | reactiveFlags.dirty;
    if (node.subs !== undefined) {
      propagate(node.subs, getRunDepth() > 0);
      if (getBatchDepth() === 0) {
        flush();
      }
    }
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
    set,
    peek,
    mutate,
    subscribe,
    get value() {
      return get();
    },
    set value(nextValue: T) {
      set(nextValue);
    },
  };
}
