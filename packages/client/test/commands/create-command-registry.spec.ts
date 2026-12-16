import { describe, expect, it, vi } from "vitest";
import { createCommandRegistry } from "#src/commands/create-command-registry";

describe("createCommandRegistry", () => {
  it("returns registered commands by id and lists them in insertion order", () => {
    const first = {
      id: "first",
      label: "First",
      isEnabled: () => true,
      run: () => true,
    };
    const second = {
      id: "second",
      label: "Second",
      isEnabled: () => false,
      run: () => true,
    };
    const registry = createCommandRegistry([first, second]);
    expect(registry.get("first")).toBe(first);
    expect(registry.get("missing")).toBeUndefined();
    expect(registry.list()).toEqual([first, second]);
  });
  it("runs an enabled command and returns its result", () => {
    const run = vi.fn(() => true);
    const registry = createCommandRegistry([
      {
        id: "action",
        label: "Action",
        isEnabled: () => true,
        run,
      },
    ]);
    expect(registry.run("action")).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("returns false without running when a command is disabled", () => {
    const run = vi.fn(() => true);
    const registry = createCommandRegistry([
      {
        id: "action",
        label: "Action",
        isEnabled: () => false,
        run,
      },
    ]);
    expect(registry.run("action")).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });
  it("returns false when running an unknown command id", () => {
    const registry = createCommandRegistry([]);
    expect(registry.run("unknown")).toBe(false);
  });
});
