import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";

describe("createState", () => {
  it("returns the initial value and updates via get, set, and value", () => {
    const ref = [1, 2];
    const state = createState(ref);
    expect(state.value).toBe(ref);
    expect(state.get()).toBe(ref);
    const next = [3, 4];
    state.set(next);
    expect(state.get()).toBe(next);
    expect(state.value).toBe(next);
  });
  it("exposes the optional name option", () => {
    const state = createState(1, { name: "test-state" });
    expect(state.name).toBe("test-state");
  });
  it("notifies other listeners after one listener is disposed", () => {
    const s = createState(0);
    const spy1 = vi.fn(() => {
      s.value;
    });
    const spy2 = vi.fn(() => {
      s.value;
    });
    const spy3 = vi.fn(() => {
      s.value;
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
  it("reads current and updated values via peek", () => {
    const s = createState(1);
    expect(s.peek()).toBe(1);
    s.value = 2;
    expect(s.peek()).toBe(2);
  });
  it("does not make surrounding effect depend on peek", () => {
    const s = createState(1);
    const spy = vi.fn(() => {
      s.peek();
    });
    createEffect(spy);
    expect(spy).toHaveBeenCalledOnce();
    s.value = 2;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not make surrounding memo depend on peek", () => {
    const s = createState(1);
    const spy = vi.fn(() => {
      s.peek();
    });
    const d = createMemo(spy);
    d.value;
    expect(spy).toHaveBeenCalledOnce();
    s.value = 2;
    d.value;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("calls subscribe immediately with current value and on updates until unsubscribed", () => {
    const spy = vi.fn();
    const a = createState(1);
    const unsubscribe = a.subscribe(spy);
    expect(spy).toHaveBeenCalledWith(1);
    a.value = 2;
    expect(spy).toHaveBeenCalledWith(2);
    unsubscribe();
    spy.mockClear();
    a.value = 3;
    expect(spy).not.toHaveBeenCalled();
  });
  it("does not trigger subscribe when a different signal read in its callback changes", () => {
    const spy = vi.fn();
    const a = createState(0);
    const b = createState(0);
    a.subscribe(() => {
      b.value;
      spy();
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    b.value += 1;
    expect(spy).not.toHaveBeenCalled();
  });
  it("does not cause surrounding effect to depend on signals read inside subscribe callback", () => {
    const spy = vi.fn();
    const a = createState(0);
    const b = createState(0);
    createEffect(() => {
      a.subscribe(() => {
        b.value;
      });
      spy();
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    b.value += 1;
    expect(spy).not.toHaveBeenCalled();
  });
  it("calls watched on first subscriber and unwatched on last detach", () => {
    const watched = vi.fn();
    const unwatched = vi.fn();
    const s = createState(1, { watched, unwatched });
    expect(watched).not.toHaveBeenCalled();
    const unsubscribe1 = s.subscribe(() => {});
    expect(watched).toHaveBeenCalledOnce();
    const unsubscribe2 = s.subscribe(() => {});
    expect(watched).toHaveBeenCalledOnce();
    unsubscribe1();
    expect(unwatched).not.toHaveBeenCalled();
    unsubscribe2();
    expect(unwatched).toHaveBeenCalledOnce();
  });
  it("allows updating the state from watched", async () => {
    const calls: number[] = [];
    const watched = vi.fn(() => {
      setTimeout(() => {
        s.value = 2;
      });
    });
    const unwatched = vi.fn();
    const s = createState(1, { watched, unwatched });
    expect(watched).not.toHaveBeenCalled();
    const unsubscribe1 = s.subscribe(() => {
      calls.push(s.value);
    });
    expect(watched).toHaveBeenCalledOnce();
    const unsubscribe2 = s.subscribe(() => {});
    expect(watched).toHaveBeenCalledOnce();
    await new Promise((resolve) => setTimeout(resolve));
    unsubscribe1();
    unsubscribe2();
    expect(unwatched).toHaveBeenCalledOnce();
    expect(calls).toEqual([1, 2]);
  });
  it("triggers subscribers and downstream memos on in-place mutate", () => {
    const state = createState({ count: 1 });
    const doubled = createMemo(() => state.get().count * 2);
    const subscriber = vi.fn();
    state.subscribe(subscriber);
    expect(subscriber).toHaveBeenCalledTimes(1);
    expect(doubled.get()).toBe(2);
    state.mutate(() => {
      state.peek().count += 1;
    });
    expect(subscriber).toHaveBeenCalledTimes(2);
    expect(state.get().count).toBe(2);
    expect(doubled.get()).toBe(4);
  });
});
