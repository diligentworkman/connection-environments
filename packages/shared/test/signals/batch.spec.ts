import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";
import { batch } from "#src/signals/runtime";

describe("batch", () => {
  it("returns the value from the callback", () => {
    expect(batch(() => 1)).toBe(1);
  });
  it("throws errors thrown from the callback", () => {
    expect(() =>
      batch(() => {
        throw Error("hello");
      }),
    ).toThrow("hello");
  });
  it("throws non-errors thrown from the callback", () => {
    try {
      batch(() => {
        throw undefined;
      });
      expect.fail();
    } catch (err) {
      expect(err).toBeUndefined();
    }
  });
  it("delays writes until batch completes", () => {
    const a = createState("a");
    const b = createState("b");
    const spy = vi.fn(() => {
      a.value + " " + b.value;
    });
    createEffect(spy);
    spy.mockClear();
    batch(() => {
      a.value = "aa";
      b.value = "bb";
    });
    expect(spy).toHaveBeenCalledOnce();
  });
  it("delays writes until outermost batch completes", () => {
    const a = createState("a");
    const b = createState("b");
    const spy = vi.fn(() => {
      a.value + ", " + b.value;
    });
    createEffect(spy);
    spy.mockClear();
    batch(() => {
      batch(() => {
        a.value += " inner";
        b.value += " inner";
      });
      a.value += " outer";
      b.value += " outer";
    });
    expect(spy).toHaveBeenCalledOnce();
  });
  it("reads signals written to inside the batch", () => {
    const a = createState("a");
    let result = "";
    batch(() => {
      a.value = "aa";
      result = a.value;
    });
    expect(result).toBe("aa");
  });
  it("reads memos with updated source signals lazily inside batch", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const spyC = vi.fn(() => b.value);
    const c = createMemo(spyC);
    const spyD = vi.fn(() => c.value);
    const d = createMemo(spyD);
    const spyE = vi.fn(() => d.value);
    const e = createMemo(spyE);
    spyC.mockClear();
    spyD.mockClear();
    spyE.mockClear();
    let result = "";
    batch(() => {
      a.value = "aa";
      result = c.value;
      expect(spyD).not.toHaveBeenCalled();
    });
    expect(result).toBe("aa");
    expect(d.value).toBe("aa");
    expect(e.value).toBe("aa");
    expect(spyC).toHaveBeenCalledOnce();
    expect(spyD).toHaveBeenCalledOnce();
    expect(spyE).toHaveBeenCalledOnce();
  });
  it("does not block writes after batching completes", () => {
    const a = createState("a");
    const b = createState("b");
    const c = createState("c");
    const d = createMemo(() => a.value + " " + b.value + " " + c.value);
    let result: string | undefined;
    createEffect(() => {
      result = d.value;
    });
    batch(() => {
      a.value = "aa";
      b.value = "bb";
    });
    c.value = "cc";
    expect(result).toBe("aa bb cc");
  });
  it("does not lead to stale signals with value read in batch", () => {
    const invokes: number[][] = [];
    const counter = createState(0);
    const double = createMemo(() => counter.value * 2);
    const triple = createMemo(() => counter.value * 3);
    createEffect(() => {
      invokes.push([double.value, triple.value]);
    });
    expect(invokes).toEqual([[0, 0]]);
    batch(() => {
      counter.value = 1;
      expect(double.value).toBe(2);
    });
    expect(invokes[1]).toEqual([2, 3]);
  });
  it("does not lead to stale signals with peek in batch", () => {
    const invokes: number[][] = [];
    const counter = createState(0);
    const double = createMemo(() => counter.value * 2);
    const triple = createMemo(() => counter.value * 3);
    createEffect(() => {
      invokes.push([double.value, triple.value]);
    });
    expect(invokes).toEqual([[0, 0]]);
    batch(() => {
      counter.value = 1;
      expect(double.peek()).toBe(2);
    });
    expect(invokes[1]).toEqual([2, 3]);
  });
  it("runs pending effects even if the batch callback throws", () => {
    const a = createState(0);
    const b = createState(1);
    const spy1 = vi.fn(() => {
      a.value;
    });
    const spy2 = vi.fn(() => {
      b.value;
    });
    createEffect(spy1);
    createEffect(spy2);
    spy1.mockClear();
    spy2.mockClear();
    expect(() =>
      batch(() => {
        a.value += 1;
        b.value += 1;
        throw Error("hello");
      }),
    ).toThrow("hello");
    expect(spy1).toHaveBeenCalledOnce();
    expect(spy2).toHaveBeenCalledOnce();
  });
  it("runs remaining pending effects even if some effects throw", () => {
    const a = createState(0);
    const spy1 = vi.fn(() => {
      a.value;
    });
    const spy2 = vi.fn(() => {
      a.value;
    });
    createEffect(() => {
      if (a.value === 1) {
        throw new Error("hello");
      }
    });
    createEffect(spy1);
    createEffect(() => {
      if (a.value === 1) {
        throw new Error("hello");
      }
    });
    createEffect(spy2);
    createEffect(() => {
      if (a.value === 1) {
        throw new Error("hello");
      }
    });
    spy1.mockClear();
    spy2.mockClear();
    expect(() =>
      batch(() => {
        a.value += 1;
      }),
    ).toThrow("hello");
    expect(spy1).toHaveBeenCalledOnce();
    expect(spy2).toHaveBeenCalledOnce();
  });
  it("runs effect first execution immediately even inside a batch", () => {
    let callCount = 0;
    const spy = vi.fn();
    batch(() => {
      createEffect(spy);
      callCount = spy.mock.calls.length;
    });
    expect(callCount).toBe(1);
  });
});
