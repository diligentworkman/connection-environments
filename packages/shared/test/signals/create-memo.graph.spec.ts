import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";

describe("createMemo graph", () => {
  it("runs memo once for multiple dependency changes", () => {
    const a = createState("a");
    const b = createState("b");
    const compute = vi.fn(() => a.value + b.value);
    const c = createMemo(compute);
    expect(c.value).toBe("ab");
    expect(compute).toHaveBeenCalledOnce();
    compute.mockClear();
    a.value = "aa";
    b.value = "bb";
    c.value;
    expect(compute).toHaveBeenCalledOnce();
  });
  it("drops A->B->A redundant updates", () => {
    const a = createState(2);
    const b = createMemo(() => a.value - 1);
    const c = createMemo(() => a.value + b.value);
    const compute = vi.fn(() => "d: " + c.value);
    const d = createMemo(compute);
    expect(d.value).toBe("d: 3");
    expect(compute).toHaveBeenCalledOnce();
    compute.mockClear();
    a.value = 4;
    d.value;
    expect(compute).toHaveBeenCalledOnce();
  });
  it("updates every node once in a diamond graph", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const c = createMemo(() => a.value);
    const spy = vi.fn(() => b.value + " " + c.value);
    const d = createMemo(spy);
    expect(d.value).toBe("a a");
    expect(spy).toHaveBeenCalledOnce();
    a.value = "aa";
    expect(d.value).toBe("aa aa");
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("updates every node once in a diamond graph with tail", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const c = createMemo(() => a.value);
    const d = createMemo(() => b.value + " " + c.value);
    const spy = vi.fn(() => d.value);
    const e = createMemo(spy);
    expect(e.value).toBe("a a");
    expect(spy).toHaveBeenCalledOnce();
    a.value = "aa";
    expect(e.value).toBe("aa aa");
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("bails out downstream memo when intermediate result is unchanged", () => {
    const a = createState("a");
    const b = createMemo(() => {
      a.value;

      return "foo";
    });
    const spy = vi.fn(() => b.value);
    const c = createMemo(spy);
    expect(c.value).toBe("foo");
    expect(spy).toHaveBeenCalledOnce();
    a.value = "aa";
    expect(c.value).toBe("foo");
    expect(spy).toHaveBeenCalledOnce();
  });
  it("updates every node once in a jagged diamond graph with tails", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const c = createMemo(() => a.value);
    const d = createMemo(() => c.value);
    const eSpy = vi.fn(() => b.value + " " + d.value);
    const e = createMemo(eSpy);
    const fSpy = vi.fn(() => e.value);
    const f = createMemo(fSpy);
    const gSpy = vi.fn(() => e.value);
    const g = createMemo(gSpy);
    expect(f.value).toBe("a a");
    expect(fSpy).toHaveBeenCalledOnce();
    expect(g.value).toBe("a a");
    expect(gSpy).toHaveBeenCalledOnce();
    eSpy.mockClear();
    fSpy.mockClear();
    gSpy.mockClear();
    a.value = "b";
    expect(e.value).toBe("b b");
    expect(eSpy).toHaveBeenCalledOnce();
    expect(f.value).toBe("b b");
    expect(fSpy).toHaveBeenCalledOnce();
    expect(g.value).toBe("b b");
    expect(gSpy).toHaveBeenCalledOnce();
    eSpy.mockClear();
    fSpy.mockClear();
    gSpy.mockClear();
    a.value = "c";
    expect(e.value).toBe("c c");
    expect(eSpy).toHaveBeenCalledOnce();
    expect(f.value).toBe("c c");
    expect(fSpy).toHaveBeenCalledOnce();
    expect(g.value).toBe("c c");
    expect(gSpy).toHaveBeenCalledOnce();
    expect(eSpy).toHaveBeenCalledBefore(fSpy);
    expect(fSpy).toHaveBeenCalledBefore(gSpy);
  });
  it("does not evaluate unlistened memos", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const spy = vi.fn(() => a.value);
    createMemo(spy);
    expect(b.value).toBe("a");
    expect(spy).not.toHaveBeenCalled();
    a.value = "aa";
    expect(b.value).toBe("aa");
    expect(spy).not.toHaveBeenCalled();
  });
  it("stops updating memo chain after listener is disposed", () => {
    const a = createState("a");
    const spyB = vi.fn(() => a.value);
    const b = createMemo(spyB);
    const spyC = vi.fn(() => b.value);
    const c = createMemo(spyC);
    const d = createMemo(() => a.value);
    let result = "";
    const handle = createEffect(() => {
      result = c.value;
    });
    expect(result).toBe("a");
    expect(d.value).toBe("a");
    spyB.mockClear();
    spyC.mockClear();
    handle.dispose();
    a.value = "aa";
    expect(spyB).not.toHaveBeenCalled();
    expect(spyC).not.toHaveBeenCalled();
    expect(d.value).toBe("aa");
  });
  it("updates subscriber even if one dependency unmarks it", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const c = createMemo(() => {
      a.value;

      return "c";
    });
    const spy = vi.fn(() => b.value + " " + c.value);
    const d = createMemo(spy);
    expect(d.value).toBe("a c");
    spy.mockClear();
    a.value = "aa";
    d.value;
    expect(spy).toReturnWith("aa c");
  });
  it("updates subscriber even if two dependencies unmark it", () => {
    const a = createState("a");
    const b = createMemo(() => a.value);
    const c = createMemo(() => {
      a.value;

      return "c";
    });
    const d = createMemo(() => {
      a.value;

      return "d";
    });
    const spy = vi.fn(() => b.value + " " + c.value + " " + d.value);
    const e = createMemo(spy);
    expect(e.value).toBe("a c d");
    spy.mockClear();
    a.value = "aa";
    e.value;
    expect(spy).toReturnWith("aa c d");
  });
  it("does not update subscriber if all dependencies unmark it", () => {
    const a = createState("a");
    const b = createMemo(() => {
      a.value;

      return "b";
    });
    const c = createMemo(() => {
      a.value;

      return "c";
    });
    const spy = vi.fn(() => b.value + " " + c.value);
    const d = createMemo(spy);
    expect(d.value).toBe("b c");
    spy.mockClear();
    a.value = "aa";
    expect(spy).not.toHaveBeenCalled();
  });
});
