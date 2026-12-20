import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";
import { untracked } from "#src/signals/runtime";

describe("untracked", () => {
  it("blocks tracking inside effects", () => {
    const a = createState(1);
    const b = createState(2);
    const spy = vi.fn(() => {
      a.value + b.value;
    });
    createEffect(() => untracked(spy));
    expect(spy).toHaveBeenCalledOnce();
    a.value = 10;
    b.value = 20;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("blocks tracking even when run inside effect created inside untracked", () => {
    const s = createState(1);
    const spy = vi.fn(() => s.value);
    untracked(() =>
      createEffect(() => {
        untracked(spy);
      }),
    );
    expect(spy).toHaveBeenCalledOnce();
    s.value = 2;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("allows signal assignments inside untracked without throwing", () => {
    const a = createState(1);
    const aChangedTime = createState(0);
    const handle = createEffect(() => {
      a.value;
      untracked(() => {
        aChangedTime.value = aChangedTime.value + 1;
      });
    });
    expect(() => {
      a.value = 2;
    }).not.toThrow();
    expect(aChangedTime.value).toBe(2);
    a.value = 3;
    expect(aChangedTime.value).toBe(3);
    handle.dispose();
  });
  it("blocks tracking inside memos", () => {
    const a = createState(1);
    const b = createState(2);
    const spy = vi.fn(() => a.value + b.value);
    const c = createMemo(() => untracked(spy));
    expect(spy).not.toHaveBeenCalled();
    expect(c.value).toBe(3);
    a.value = 10;
    c.value;
    b.value = 20;
    c.value;
    expect(spy).toHaveBeenCalledOnce();
    expect(c.value).toBe(3);
  });
});
