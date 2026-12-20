import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";
import { batch } from "#src/signals/runtime";

describe("createEffect", () => {
  it("runs the callback immediately", () => {
    const s = createState(123);
    const spy = vi.fn(() => {
      s.value;
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalled();
  });
  it("subscribes to signals", () => {
    const s = createState(123);
    const spy = vi.fn(() => {
      s.value;
    });
    createEffect(spy);
    spy.mockClear();
    s.value = 42;
    expect(spy).toHaveBeenCalled();
  });
  it("subscribes to multiple signals", () => {
    const a = createState("a");
    const b = createState("b");
    const spy = vi.fn(() => {
      a.value;
      b.value;
    });
    createEffect(spy);
    spy.mockClear();
    a.value = "aa";
    b.value = "bb";
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("disposes of subscriptions", () => {
    const a = createState("a");
    const b = createState("b");
    const spy = vi.fn(() => {
      a.value + " " + b.value;
    });
    const handle = createEffect(spy);
    spy.mockClear();
    handle.dispose();
    expect(spy).not.toHaveBeenCalled();
    a.value = "aa";
    b.value = "bb";
    expect(spy).not.toHaveBeenCalled();
  });
  it("conditionally unsubscribes from signals", () => {
    const a = createState("a");
    const b = createState("b");
    const cond = createState(true);
    const spy = vi.fn(() => {
      cond.value ? a.value : b.value;
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalledOnce();
    b.value = "bb";
    expect(spy).toHaveBeenCalledOnce();
    cond.value = false;
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockClear();
    a.value = "aaa";
    expect(spy).not.toHaveBeenCalled();
  });
  it("batches writes inside an effect body", () => {
    const a = createState("a");
    const spy = vi.fn(() => {
      a.value;
    });
    createEffect(spy);
    spy.mockClear();
    createEffect(() => {
      a.value = "aa";
      a.value = "aaa";
    });
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not recompute when notified but no direct dependency changed", () => {
    const s = createState(0);
    const c = createMemo(() => {
      s.value;

      return 0;
    });
    const spy = vi.fn(() => {
      c.value;
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    s.value = 1;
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
    createEffect(() => {
      if (a.value === 0) {
        c.value;
      }
    });
    expect(spy).toHaveBeenCalledOnce();
    batch(() => {
      b.value = 1;
      a.value = 1;
    });
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not recompute dependencies out of order", () => {
    const a = createState(1);
    const b = createState(1);
    const c = createState(1);
    const spy = vi.fn(() => c.value);
    const d = createMemo(spy);
    createEffect(() => {
      if (a.value > 0) {
        b.value;
        d.value;
      } else {
        b.value;
      }
    });
    spy.mockClear();
    batch(() => {
      a.value = 2;
      b.value = 2;
      c.value = 2;
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    batch(() => {
      a.value = -1;
      b.value = -1;
      c.value = -1;
    });
    expect(spy).not.toHaveBeenCalled();
  });
  it("recomputes if a dependency changes during computation after becoming a dependency", () => {
    const a = createState(0);
    const spy = vi.fn(() => {
      if (a.value === 0) {
        a.value += 1;
      }
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("does not subscribe to anything if first run throws", () => {
    const s = createState(0);
    const spy = vi.fn(() => {
      s.value;
      throw new Error("test");
    });
    expect(() => createEffect(spy)).toThrow("test");
    expect(spy).toHaveBeenCalledOnce();
    s.value += 1;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("throws on direct cycles", () => {
    const a = createState(0);
    let iterations = 0;
    const fn = () =>
      createEffect(() => {
        if (iterations++ > 200) {
          throw new Error("test failed");
        }
        a.value;
        a.value = Number.NaN;
      });
    expect(fn).toThrow(/Cycle detected/);
  });
  it("throws on indirect cycles through memo", () => {
    const a = createState(0);
    let iterations = 0;
    const c = createMemo(() => {
      a.value;
      a.value = Number.NaN;

      return Number.NaN;
    });
    const fn = () =>
      createEffect(() => {
        if (iterations++ > 200) {
          throw new Error("test failed");
        }
        c.value;
      });
    expect(fn).toThrow(/Cycle detected/);
  });
  it("allows disposing effect multiple times", () => {
    const handle = createEffect(() => undefined);
    handle.dispose();
    expect(() => handle.dispose()).not.toThrow();
  });
  it("allows disposing a running effect", () => {
    const a = createState(0);
    const spy = vi.fn();
    const handle = createEffect(() => {
      if (a.value === 1) {
        handle.dispose();
        spy();
      }
    });
    expect(spy).not.toHaveBeenCalled();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
    a.value = 2;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not run if triggered and then disposed inside a batch", () => {
    const a = createState(0);
    const spy = vi.fn(() => {
      a.value;
    });
    const handle = createEffect(spy);
    spy.mockClear();
    batch(() => {
      a.value = 1;
      handle.dispose();
    });
    expect(spy).not.toHaveBeenCalled();
  });
  it("does not run if triggered, disposed, and triggered again inside a batch", () => {
    const a = createState(0);
    const spy = vi.fn(() => {
      a.value;
    });
    const handle = createEffect(spy);
    spy.mockClear();
    batch(() => {
      a.value = 1;
      handle.dispose();
      a.value = 2;
    });
    expect(spy).not.toHaveBeenCalled();
  });
  it("does not rerun parent effect when nested child effect signal changes", () => {
    const parentSignal = createState(0);
    const childSignal = createState(0);
    const parentEffect = vi.fn(() => {
      parentSignal.value;
    });
    const childEffect = vi.fn(() => {
      childSignal.value;
    });
    createEffect(() => {
      parentEffect();
      createEffect(childEffect);
    });
    expect(parentEffect).toHaveBeenCalledOnce();
    expect(childEffect).toHaveBeenCalledOnce();
    childSignal.value = 1;
    expect(parentEffect).toHaveBeenCalledOnce();
    expect(childEffect).toHaveBeenCalledTimes(2);
    parentSignal.value = 1;
    expect(parentEffect).toHaveBeenCalledTimes(2);
    expect(childEffect).toHaveBeenCalledTimes(3);
  });
});
