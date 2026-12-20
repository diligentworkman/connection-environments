import { describe, expect, it, vi } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createMemo } from "#src/signals/create-memo";
import { createState } from "#src/signals/create-state";

describe("createEffect cleanup", () => {
  it("calls cleanup callback before next run", () => {
    const a = createState(0);
    const spy = vi.fn();
    createEffect(() => {
      a.value;

      return spy;
    });
    expect(spy).not.toHaveBeenCalled();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
    a.value = 2;
    expect(spy).toHaveBeenCalledTimes(2);
  });
  it("calls only the cleanup callback from the previous run", () => {
    const spy1 = vi.fn();
    const spy2 = vi.fn();
    const spy3 = vi.fn();
    const a = createState(spy1);
    createEffect(() => a.value);
    expect(spy1).not.toHaveBeenCalled();
    expect(spy2).not.toHaveBeenCalled();
    expect(spy3).not.toHaveBeenCalled();
    a.value = spy2;
    expect(spy1).toHaveBeenCalledOnce();
    expect(spy2).not.toHaveBeenCalled();
    expect(spy3).not.toHaveBeenCalled();
    a.value = spy3;
    expect(spy1).toHaveBeenCalledOnce();
    expect(spy2).toHaveBeenCalledOnce();
    expect(spy3).not.toHaveBeenCalled();
  });
  it("calls cleanup callback when disposed", () => {
    const spy = vi.fn();
    const handle = createEffect(() => spy);
    expect(spy).not.toHaveBeenCalled();
    handle.dispose();
    expect(spy).toHaveBeenCalledOnce();
  });
  it("runs cleanup in an implicit batch", () => {
    const a = createState(0);
    const b = createState("a");
    const c = createState("b");
    const spy = vi.fn();
    createEffect(() => {
      b.value;
      c.value;
      spy(b.value + c.value);
    });
    createEffect(() => {
      a.value;

      return () => {
        b.value = "x";
        c.value = "y";
      };
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
    expect(spy).toHaveBeenCalledWith("xy");
  });
  it("does not retrigger effect if cleanup modifies one of its dependencies", () => {
    const a = createState(0);
    const spy = vi.fn();
    createEffect(() => {
      spy(a.value);

      return () => {
        a.value = 2;
      };
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
    expect(spy).toHaveBeenCalledWith(2);
  });
  it("runs cleanup if effect disposes itself", () => {
    const a = createState(0);
    const spy = vi.fn();
    const handle = createEffect(() => {
      if (a.value > 0) {
        handle.dispose();

        return spy;
      }
    });
    expect(spy).not.toHaveBeenCalled();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
    a.value = 2;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("does not run effect if cleanup function disposes it", () => {
    const a = createState(0);
    const spy = vi.fn();
    const handle = createEffect(() => {
      a.value;
      spy();

      return () => {
        handle.dispose();
      };
    });
    expect(spy).toHaveBeenCalledOnce();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("resets cleanup if effect throws on re-run", () => {
    const a = createState(0);
    const spy = vi.fn();
    createEffect(() => {
      if (a.value === 0) {
        return spy;
      }
      throw new Error("hello");
    });
    expect(spy).not.toHaveBeenCalled();
    expect(() => {
      a.value = 1;
    }).toThrow("hello");
    expect(spy).toHaveBeenCalledOnce();
    a.value = 0;
    expect(spy).toHaveBeenCalledOnce();
  });
  it("disposes effect if cleanup callback throws", () => {
    const a = createState(0);
    const spy = vi.fn();
    createEffect(() => {
      if (a.value === 0) {
        return () => {
          throw new Error("hello");
        };
      }
      spy();
    });
    expect(spy).not.toHaveBeenCalled();
    expect(() => {
      a.value += 1;
    }).toThrow("hello");
    expect(spy).not.toHaveBeenCalled();
    a.value += 1;
    expect(spy).not.toHaveBeenCalled();
  });
  it("runs cleanups outside any evaluation context", () => {
    const spy = vi.fn();
    const a = createState(0);
    const b = createState(0);
    const c = createMemo(() => {
      if (a.value === 0) {
        createEffect(() => {
          return () => {
            b.value;
          };
        });
      }

      return a.value;
    });
    createEffect(() => {
      spy();
      c.value;
    });
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    a.value = 1;
    expect(spy).toHaveBeenCalledOnce();
    spy.mockClear();
    b.value = 1;
    expect(spy).not.toHaveBeenCalled();
  });
  it("automatically links nested effects and disposes them with parent", () => {
    const s = createState(0);
    const childSpy = vi.fn();
    const parentHandle = createEffect(() => {
      createEffect(() => {
        s.value;
        childSpy();
      });
    });
    childSpy.mockClear();
    parentHandle.dispose();
    s.value = 1;
    expect(childSpy).not.toHaveBeenCalled();
  });
  it("disposes all sibling child effects when parent is disposed", () => {
    const s = createState(0);
    const child1Spy = vi.fn();
    const child2Spy = vi.fn();
    const parentHandle = createEffect(() => {
      createEffect(() => {
        s.value;
        child1Spy();
      });
      createEffect(() => {
        s.value;
        child2Spy();
      });
    });
    child1Spy.mockClear();
    child2Spy.mockClear();
    parentHandle.dispose();
    s.value = 1;
    expect(child1Spy).not.toHaveBeenCalled();
    expect(child2Spy).not.toHaveBeenCalled();
  });
  it("disposes old child effects when parent re-runs", () => {
    const trigger = createState(0);
    const data = createState(0);
    const childSpy = vi.fn();
    createEffect(() => {
      trigger.value;
      createEffect(() => {
        data.value;
        childSpy();
      });
    });
    childSpy.mockClear();
    trigger.value += 1;
    childSpy.mockClear();
    data.value += 1;
    expect(childSpy).toHaveBeenCalledTimes(1);
  });
  it("unlinks child effect cleanly from parent when disposed manually", () => {
    const s = createState(0);
    const childSpy = vi.fn();
    let childHandle: ReturnType<typeof createEffect>;
    const parentHandle = createEffect(() => {
      childHandle = createEffect(() => {
        s.value;
        childSpy();
      });
    });
    childHandle!.dispose();
    childSpy.mockClear();
    s.value += 1;
    expect(childSpy).not.toHaveBeenCalled();
    parentHandle.dispose();
  });
  it("handles multiple levels of nested effect disposal", () => {
    const s = createState(0);
    const deepSpy = vi.fn();
    const rootHandle = createEffect(() => {
      createEffect(() => {
        createEffect(() => {
          s.value;
          deepSpy();
        });
      });
    });
    deepSpy.mockClear();
    rootHandle.dispose();
    s.value += 1;
    expect(deepSpy).not.toHaveBeenCalled();
  });
  it("cleans up inner before outer on outer re-run before new run", () => {
    const log: string[] = [];
    const a = createState(0);
    createEffect(() => {
      a.get();
      log.push("outer:run");
      createEffect(() => {
        log.push("inner:run");

        return () => log.push("inner:cleanup");
      });

      return () => log.push("outer:cleanup");
    });
    expect(log).toEqual(["outer:run", "inner:run"]);
    log.length = 0;
    a.set(1);
    expect(log).toEqual([
      "inner:cleanup",
      "outer:cleanup",
      "outer:run",
      "inner:run",
    ]);
  });
  it("cleans up inner before outer on dispose", () => {
    const log: string[] = [];
    const handle = createEffect(() => {
      log.push("outer:run");
      createEffect(() => {
        log.push("inner:run");

        return () => log.push("inner:cleanup");
      });

      return () => log.push("outer:cleanup");
    });
    log.length = 0;
    handle.dispose();
    expect(log).toEqual(["inner:cleanup", "outer:cleanup"]);
  });
  it("cleans up sibling effects in reverse creation order (LIFO) on dispose", () => {
    const log: string[] = [];
    const handle = createEffect(() => {
      createEffect(() => () => log.push("inner1:cleanup"));
      createEffect(() => () => log.push("inner2:cleanup"));
      createEffect(() => () => log.push("inner3:cleanup"));

      return () => log.push("outer:cleanup");
    });
    handle.dispose();
    expect(log).toEqual([
      "inner3:cleanup",
      "inner2:cleanup",
      "inner1:cleanup",
      "outer:cleanup",
    ]);
  });
  it("cleans up sibling effects in reverse creation order (LIFO) on outer re-run", () => {
    const log: string[] = [];
    const a = createState(0);
    createEffect(() => {
      a.get();
      createEffect(() => () => log.push("inner1:cleanup"));
      createEffect(() => () => log.push("inner2:cleanup"));
      createEffect(() => () => log.push("inner3:cleanup"));

      return () => log.push("outer:cleanup");
    });
    log.length = 0;
    a.set(1);
    expect(log.slice(0, 4)).toEqual([
      "inner3:cleanup",
      "inner2:cleanup",
      "inner1:cleanup",
      "outer:cleanup",
    ]);
  });
  it("cleans up three-level nested effects deepest first on dispose", () => {
    const log: string[] = [];
    const handle = createEffect(() => {
      createEffect(() => {
        createEffect(() => () => log.push("grandchild:cleanup"));

        return () => log.push("child:cleanup");
      });

      return () => log.push("outer:cleanup");
    });
    handle.dispose();
    expect(log).toEqual([
      "grandchild:cleanup",
      "child:cleanup",
      "outer:cleanup",
    ]);
  });
  it("cleans up child effects in LIFO order when memo becomes unwatched", () => {
    const log: string[] = [];
    const c = createMemo(() => {
      createEffect(() => () => log.push("e1"));
      createEffect(() => () => log.push("e2"));
      createEffect(() => () => log.push("e3"));

      return 0;
    });
    const handle = createEffect(() => {
      c.get();
    });
    log.length = 0;
    handle.dispose();
    expect(log).toEqual(["e3", "e2", "e1"]);
  });
  it("runs old inner cleanup before new inner setup when memo re-evaluates", () => {
    const a = createState(0);
    const log: string[] = [];
    const c = createMemo(() => {
      log.push("computed:eval");
      createEffect(() => {
        log.push("inner:run");

        return () => log.push("inner:cleanup");
      });

      return a.get();
    });
    createEffect(() => {
      c.get();
    });
    log.length = 0;
    a.set(1);
    expect(log).toEqual(["inner:cleanup", "computed:eval", "inner:run"]);
  });
  it("preserves cleanup order on outer re-run after a prior inner-only re-run", () => {
    const a = createState(0);
    const b = createState(0);
    const log: string[] = [];
    createEffect(() => {
      a.get();
      log.push("outer:run");
      createEffect(() => {
        b.get();
        log.push("inner:run");

        return () => log.push("inner:cleanup");
      });

      return () => log.push("outer:cleanup");
    });
    b.set(1);
    log.length = 0;
    a.set(1);
    expect(log).toEqual([
      "inner:cleanup",
      "outer:cleanup",
      "outer:run",
      "inner:run",
    ]);
  });
});
