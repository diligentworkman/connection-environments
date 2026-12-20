import { describe, expect, it } from "vitest";
import { createEffect } from "#src/signals/create-effect";
import { createEffectScope } from "#src/signals/create-effect-scope";
import { createState } from "#src/signals/create-state";

describe("createEffectScope", () => {
  it("runs child effect cleanup when scope is disposed", () => {
    const log: string[] = [];
    const scope = createEffectScope(() => {
      createEffect(() => {
        return () => log.push("inner:cleanup");
      });
    });
    scope.dispose();
    expect(log).toEqual(["inner:cleanup"]);
  });
  it("cleans up sibling effects in reverse creation order (LIFO)", () => {
    const log: string[] = [];
    const scope = createEffectScope(() => {
      createEffect(() => {
        return () => log.push("e1:cleanup");
      });
      createEffect(() => {
        return () => log.push("e2:cleanup");
      });
      createEffect(() => {
        return () => log.push("e3:cleanup");
      });
    });
    scope.dispose();
    expect(log).toEqual(["e3:cleanup", "e2:cleanup", "e1:cleanup"]);
  });
  it("cleans up nested effects depth-first in reverse order", () => {
    const log: string[] = [];
    const scope = createEffectScope(() => {
      createEffect(() => {
        createEffect(() => {
          return () => log.push("grandchild:cleanup");
        });

        return () => log.push("child:cleanup");
      });
    });
    scope.dispose();
    expect(log).toEqual(["grandchild:cleanup", "child:cleanup"]);
  });
  it("disposes intermediate scope before outer cleanup on outer re-run", () => {
    const a = createState(0);
    const log: string[] = [];
    createEffect(() => {
      a.get();
      log.push("outer:run");
      createEffectScope(() => {
        createEffect(() => {
          log.push("inner:run");

          return () => log.push("inner:cleanup");
        });
      });

      return () => log.push("outer:cleanup");
    });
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
