import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";
import { batch } from "#src/signals/runtime";
import type { MemoSignal, StateSignal } from "#src/signals/types";

type ReadonlySignal = MemoSignal<any>;
type Signal = StateSignal<any>;

declare const gc: (() => void) | undefined;

describe("createMemo", () => {
  it("returns value via get and value and exposes name", () => {
    const a = createState("a");
    const b = createState("b");
    const c = createMemo(() => a.value + b.value, { name: "test-memo" });
    expect(c.name).toBe("test-memo");
    expect(c.value).toBe("ab");
    expect(c.get()).toBe("ab");
  });
  it("returns updated value when dependency changes", () => {
    const a = createState("a");
    const b = createState("b");
    const c = createMemo(() => a.value + b.value);
    expect(c.value).toBe("ab");
    a.value = "aa";
    expect(c.value).toBe("aab");
  });
  it("supports subscribe immediately, on updates, and stops on unsubscribe", () => {
    const state = createState(1);
    const memo = createMemo(() => state.get() * 2);
    const callback = vi.fn();
    const unsubscribe = memo.subscribe(callback);
    expect(callback).toHaveBeenCalledWith(2);
    state.set(2);
    expect(callback).toHaveBeenCalledWith(4);
    callback.mockClear();
    unsubscribe();
    state.set(3);
    expect(callback).not.toHaveBeenCalled();
  });
  it("computes lazily on demand", () => {
    const a = createState("a");
    const b = createState("b");
    const spy = vi.fn(() => a.value + b.value);
    const c = createMemo(spy);
    expect(spy).not.toHaveBeenCalled();
    c.value;
    expect(spy).toHaveBeenCalledOnce();
    a.value = "x";
    b.value = "y";
    expect(spy).toHaveBeenCalledOnce();
    c.value;
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("recomputes only when a dependency has changed", () => {
    const a = createState("a");
    const spy = vi.fn(() => a.value);
    const c = createMemo(spy);
    c.value;
    expect(spy).toHaveBeenCalledOnce();
    a.value = "a";
    c.value;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("recomputes if a dependency changes during computation after becoming a dependency", () => {
    const a = createState(0);
    const spy = vi.fn(() => {
      a.value += 1;
    });
    const c = createMemo(spy);
    c.value;
    expect(spy).toHaveBeenCalledOnce();
    c.value;
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("detects simple dependency cycles", () => {
    const a: ReadonlySignal = createMemo(() => a.value);
    expect(() => a.value).toThrow(/Cycle detected/);
  });
  it("detects deep dependency cycles", () => {
    const a: ReadonlySignal = createMemo(() => b.value);
    const b: ReadonlySignal = createMemo(() => c.value);
    const c: ReadonlySignal = createMemo(() => d.value);
    const d: ReadonlySignal = createMemo(() => a.value);
    expect(() => a.value).toThrow(/Cycle detected/);
  });
  it("does not allow a memo to become a direct dependency of itself", () => {
    const spy = vi.fn(() => {
      try {
        a.value;
      } catch {
        // intentionally swallowed
      }
    });
    const a = createMemo(spy);
    a.value;
    expect(() => createEffect(() => a.value)).not.toThrow();
  });
  it("caches thrown errors and recomputes only after a dependency changes", () => {
    const a = createState(0);
    const spy = vi.fn(() => {
      a.value;
      throw new Error();
    });
    const c = createMemo(spy);
    expect(() => c.value).toThrow();
    expect(() => c.value).toThrow();
    expect(spy).toHaveBeenCalledOnce();
    a.value = 1;
    expect(() => c.value).toThrow();
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("caches thrown non-errors and recomputes only after a dependency changes", () => {
    const a = createState(0);
    const spy = vi.fn();
    const c = createMemo(() => {
      a.value;
      spy();
      throw undefined;
    });
    try {
      c.value;
      expect.fail();
    } catch (err) {
      expect(err).toBeUndefined();
    }
    try {
      c.value;
      expect.fail();
    } catch (err) {
      expect(err).toBeUndefined();
    }
    expect(spy).toHaveBeenCalledOnce();
    a.value = 1;
    try {
      c.value;
      expect.fail();
    } catch (err) {
      expect(err).toBeUndefined();
    }
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("conditionally unsubscribes from unused dependencies", () => {
    const a = createState("a");
    const b = createState("b");
    const cond = createState(true);
    const spy = vi.fn(() => (cond.value ? a.value : b.value));
    const c = createMemo(spy);
    expect(c.value).toBe("a");
    expect(spy).toHaveBeenCalledOnce();
    b.value = "bb";
    expect(c.value).toBe("a");
    expect(spy).toHaveBeenCalledOnce();
    cond.value = false;
    expect(c.value).toBe("bb");
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockClear();
    a.value = "aaa";
    expect(c.value).toBe("bb");
    expect(spy).not.toHaveBeenCalled();
  });
  it("calls watched on first subscription and unwatched on last detach", () => {
    const watched = vi.fn();
    const unwatched = vi.fn();
    const s = createMemo(() => 1, { watched, unwatched });
    expect(watched).not.toHaveBeenCalled();
    const unsubscribe1 = s.subscribe(() => {});
    expect(watched).toHaveBeenCalledOnce();
    const unsubscribe2 = s.subscribe(() => {});
    expect(watched).toHaveBeenCalledOnce();
    unsubscribe1();
    unsubscribe2();
    expect(unwatched).toHaveBeenCalledOnce();
  });
  it("calls watched and unwatched for nested signal dependencies", () => {
    const watched = vi.fn();
    const unwatched = vi.fn();
    const s = createState(1, { watched, unwatched });
    const c = createMemo(() => s.value + 1, { watched, unwatched });
    expect(watched).not.toHaveBeenCalled();
    const unsubscribe1 = c.subscribe(() => {});
    expect(watched).toHaveBeenCalledTimes(2);
    const unsubscribe2 = s.subscribe(() => {});
    expect(watched).toHaveBeenCalledTimes(2);
    unsubscribe2();
    unsubscribe1();
    expect(unwatched).toHaveBeenCalledTimes(2);
  });
  it("treats undefined value separately from uninitialized value", () => {
    const a = createState(0);
    const spy = vi.fn(() => undefined);
    const c = createMemo(spy);
    expect(c.value).toBeUndefined();
    a.value = 1;
    expect(c.value).toBeUndefined();
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not leak errors raised by dependencies when caught", () => {
    const a = createState(0);
    const b = createMemo(() => {
      a.value;
      throw new Error("error");
    });
    const c = createMemo(() => {
      try {
        b.value;
      } catch {
        return "ok";
      }
    });
    expect(c.value).toBe("ok");
    a.value = 1;
    expect(c.value).toBe("ok");
  });
  it("propagates notifications even right after first subscription", () => {
    const a = createState(0);
    const b = createMemo(() => a.value);
    const c = createMemo(() => b.value);
    c.value;
    const spy = vi.fn(() => {
      c.value;
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("marks memo as outdated right after first subscription", () => {
    const s = createState(0);
    const c = createMemo(() => s.value);
    c.value;
    s.value = 1;
    createEffect(() => {
      c.value;
    });
    expect(c.value).toBe(1);
  });
  it("propagates notifications to other listeners after one listener is disposed", () => {
    const s = createState(0);
    const c = createMemo(() => s.value);
    const spy1 = vi.fn(() => {
      c.value;
    });
    const spy2 = vi.fn(() => {
      c.value;
    });
    const spy3 = vi.fn(() => {
      c.value;
    });
    createEffect(spy1);
    const handle = createEffect(spy2);
    createEffect(spy3);
    expect(spy1).toHaveBeenCalledOnce();
    expect(spy2).toHaveBeenCalledOnce();
    expect(spy3).toHaveBeenCalledOnce();
    handle.dispose();
    s.value = 1;
    expect(spy1).toHaveBeenCalledTimes(2);
    expect(spy2).toHaveBeenCalledOnce();
    expect(spy3).toHaveBeenCalledTimes(2);
  });
  it("does not recompute dependencies out of order", () => {
    const a = createState(1);
    const b = createState(1);
    const c = createState(1);
    const spy = vi.fn(() => c.value);
    const d = createMemo(spy);
    const e = createMemo(() => {
      if (a.value > 0) {
        b.value;
        d.value;
      } else {
        b.value;
      }
    });
    e.value;
    spy.mockClear();
    a.value = 2;
    b.value = 2;
    c.value = 2;
    e.value;
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = -1;
    b.value = -1;
    c.value = -1;
    e.value;
    expect(spy).not.toHaveBeenCalled();
  });
  it("does not recompute dependencies unnecessarily under batch", () => {
    const spy = vi.fn();
    const a = createState(0);
    const b = createState(0);
    const c = createMemo(() => {
      b.value;
      spy();
    });
    const d = createMemo(() => {
      if (a.value === 0) {
        c.value;
      }
    });
    d.value;
    expect(spy).toHaveBeenCalledOnce();
    batch(() => {
      b.value = 1;
      a.value = 1;
    });
    d.value;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("throws when writing to a memo value property", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const fn = () => {
      (b as Signal).value = "aa";
    };
    expect(fn).toThrow(/Cannot set property value/);
  });
  it("keeps graph consistent on errors during activation", () => {
    const a = createState(0);
    const b = createMemo(() => {
      throw new Error("fail");
    });
    const c = createMemo(() => a.value);
    expect(() => b.value).toThrow("fail");
    a.value = 1;
    expect(c.value).toBe(1);
  });
  it("keeps graph consistent on errors in memos", () => {
    const a = createState(0);
    const b = createMemo(() => {
      if (a.value === 1) {
        throw new Error("fail");
      }

      return a.value;
    });
    const c = createMemo(() => b.value);
    expect(c.value).toBe(0);
    a.value = 1;
    expect(() => b.value).toThrow("fail");
    a.value = 2;
    expect(c.value).toBe(2);
  });
  it("supports lazy conditional branches", () => {
    const a = createState(0);
    const b = createMemo(() => a.value);
    const c = createMemo(() => (a.value > 0 ? a.value : b.value));
    expect(c.value).toBe(0);
    a.value = 1;
    expect(c.value).toBe(1);
    a.value = 0;
    expect(c.value).toBe(0);
  });
  it.runIf(typeof gc !== "undefined")(
    "is garbage collectable if nothing is listening to its changes",
    async () => {
      const s = createState(0);
      const ref = new WeakRef(createMemo(() => s.value));
      (gc as () => void)();
      await new Promise((resolve) => setTimeout(resolve, 0));
      (gc as () => void)();
      expect(ref.deref()).toBeUndefined();
    },
  );
  it.runIf(typeof gc !== "undefined")(
    "is garbage collectable after it has lost all of its listeners",
    async () => {
      const s = createState(0);
      let ref: WeakRef<ReadonlySignal>;
      let dispose: () => void;
      (() => {
        const c = createMemo(() => s.value);
        ref = new WeakRef(c);
        dispose = createEffect(() => {
          c.value;
        }).dispose;
      })();
      dispose();
      (gc as () => void)();
      await new Promise((resolve) => setTimeout(resolve, 0));
      (gc as () => void)();
      expect(ref.deref()).toBeUndefined();
    },
  );
});
