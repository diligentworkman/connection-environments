import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";
import type { MemoSignal } from "#src/signals/types";

type ReadonlySignal = MemoSignal<any>;

describe("createMemo peek", () => {
  it("reads value via peek and refreshes if stale", () => {
    const s = createState(1);
    const c = createMemo(() => s.value);
    expect(c.peek()).toBe(1);
    s.value = 2;
    expect(c.peek()).toBe(2);
  });
  it("throws from peek when evaluation throws or previously threw", () => {
    const c = createMemo(() => {
      throw Error("test");
    });
    expect(() => c.peek()).toThrow("test");
    expect(() => c.value).toThrow("test");
    expect(() => c.peek()).toThrow("test");
  });
  it("detects simple dependency cycles via peek", () => {
    const a: ReadonlySignal = createMemo(() => a.peek());
    expect(() => a.peek()).toThrow(/Cycle detected/);
  });
  it("detects deep dependency cycles via peek", () => {
    const a: ReadonlySignal = createMemo(() => b.value);
    const b: ReadonlySignal = createMemo(() => c.value);
    const c: ReadonlySignal = createMemo(() => d.value);
    const d: ReadonlySignal = createMemo(() => a.peek());
    expect(() => a.peek()).toThrow(/Cycle detected/);
  });
  it("does not make surrounding effect depend on peeked memo", () => {
    const s = createState(1);
    const c = createMemo(() => s.value);
    const spy = vi.fn(() => {
      c.peek();
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalledOnce();
    s.value = 2;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not make surrounding memo depend on peeked memo", () => {
    const s = createState(1);
    const c = createMemo(() => s.value);
    const spy = vi.fn(() => {
      c.peek();
    });
    const d = createMemo(spy);
    d.value;
    expect(spy).toHaveBeenCalledOnce();
    s.value = 2;
    d.value;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not make surrounding effect depend on peeked memo dependencies", () => {
    const a = createState(1);
    const b = createMemo(() => a.value);
    const spy = vi.fn();
    createEffect(() => {
      spy();
      b.peek();
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = 1;
    expect(spy).not.toHaveBeenCalled();
  });
  it("does not make surrounding memo depend on peeked memo dependencies", () => {
    const a = createState(1);
    const b = createMemo(() => a.value);
    const spy = vi.fn();
    const d = createMemo(() => {
      spy();
      b.peek();
    });
    d.value;
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = 1;
    d.value;
    expect(spy).not.toHaveBeenCalled();
  });
});
