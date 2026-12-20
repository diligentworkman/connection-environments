import { reactiveFlags } from "./constants.js";
import { disposeScope, link, setActiveSub } from "./runtime.js";
import type { EffectScopeHandle, EffectScopeNode } from "./types.js";

export function createEffectScope(fn: () => void): EffectScopeHandle {
  const scopeNode: EffectScopeNode = {
    kind: "scope",
    disposed: false,
    flags: reactiveFlags.none,
  };
  const prevSub = setActiveSub(scopeNode);
  if (prevSub !== undefined) {
    link(scopeNode, prevSub, 0);
    prevSub.flags |= reactiveFlags.hasChildEffect;
  }
  try {
    fn();
  } finally {
    setActiveSub(prevSub);
  }

  return {
    dispose() {
      disposeScope(scopeNode);
    },
  };
}
