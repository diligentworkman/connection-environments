import { reactiveFlags } from "./constants.js";
import type {
  Link,
  ReactiveNode,
  ReactiveSystem,
  ReactiveSystemHooks,
  StackNode,
} from "./types.js";

export function createReactiveSystem({
  update,
  notify,
  watched,
  unwatched,
}: ReactiveSystemHooks): ReactiveSystem {
  function isValidLink(checkLink: Link, sub: ReactiveNode): boolean {
    let link = sub.depsTail;
    while (link !== undefined) {
      if (link === checkLink) {
        return true;
      }
      link = link.prevDep;
    }

    return false;
  }

  function link(dep: ReactiveNode, sub: ReactiveNode, version: number): void {
    const prevDep = sub.depsTail;
    if (prevDep !== undefined && prevDep.dep === dep) {
      return;
    }
    const nextDep = prevDep !== undefined ? prevDep.nextDep : sub.deps;
    if (nextDep !== undefined && nextDep.dep === dep) {
      nextDep.version = version;
      sub.depsTail = nextDep;

      return;
    }
    const prevSub = dep.subsTail;
    if (
      prevSub !== undefined &&
      prevSub.version === version &&
      prevSub.sub === sub
    ) {
      return;
    }
    const newLink: Link = {
      version,
      dep,
      sub,
      prevDep,
      nextDep,
      prevSub,
      nextSub: undefined,
    };
    sub.depsTail = newLink;
    dep.subsTail = newLink;
    if (nextDep !== undefined) {
      nextDep.prevDep = newLink;
    }
    if (prevDep !== undefined) {
      prevDep.nextDep = newLink;
    } else {
      sub.deps = newLink;
    }
    if (prevSub !== undefined) {
      prevSub.nextSub = newLink;
    } else {
      dep.subs = newLink;
      watched?.(dep);
    }
  }

  function unlink(targetLink: Link, sub = targetLink.sub): Link | undefined {
    const { dep, prevDep, nextDep, nextSub, prevSub } = targetLink;
    if (nextDep !== undefined) {
      nextDep.prevDep = prevDep;
    } else {
      sub.depsTail = prevDep;
    }
    if (prevDep !== undefined) {
      prevDep.nextDep = nextDep;
    } else {
      sub.deps = nextDep;
    }
    if (nextSub !== undefined) {
      nextSub.prevSub = prevSub;
    } else {
      dep.subsTail = prevSub;
    }
    if (prevSub !== undefined) {
      prevSub.nextSub = nextSub;
    } else {
      dep.subs = nextSub;
      if (dep.subs === undefined) {
        unwatched(dep);
      }
    }

    return nextDep;
  }

  function shallowPropagate(startLink: Link): void {
    let currentLink: Link | undefined = startLink;
    do {
      const sub = currentLink.sub;
      const flags = sub.flags;
      if (
        (flags & (reactiveFlags.pending | reactiveFlags.dirty)) ===
        reactiveFlags.pending
      ) {
        sub.flags = flags | reactiveFlags.dirty;
        if (
          (flags & (reactiveFlags.watching | reactiveFlags.recursedCheck)) ===
          reactiveFlags.watching
        ) {
          notify(sub);
        }
      }
      currentLink = currentLink.nextSub;
    } while (currentLink !== undefined);
  }

  function propagate(startLink: Link, innerWrite: boolean): void {
    let currentLink: Link = startLink;
    let next = currentLink.nextSub;
    let stack: StackNode<Link | undefined> | undefined;

    top: do {
      const sub = currentLink.sub;
      let flags = sub.flags;

      if (
        !(
          flags &
          (reactiveFlags.recursedCheck |
            reactiveFlags.recursed |
            reactiveFlags.dirty |
            reactiveFlags.pending)
        )
      ) {
        sub.flags = flags | reactiveFlags.pending;
        if (innerWrite) {
          sub.flags |= reactiveFlags.recursed;
        }
      } else if (!(flags & (reactiveFlags.recursedCheck | reactiveFlags.recursed))) {
        flags = reactiveFlags.none;
      } else if (!(flags & reactiveFlags.recursedCheck)) {
        sub.flags = (flags & ~reactiveFlags.recursed) | reactiveFlags.pending;
      } else if (
        !(flags & (reactiveFlags.dirty | reactiveFlags.pending)) &&
        isValidLink(currentLink, sub)
      ) {
        sub.flags = flags | (reactiveFlags.recursed | reactiveFlags.pending);
        flags &= reactiveFlags.mutable;
      } else {
        flags = reactiveFlags.none;
      }

      if (flags & reactiveFlags.watching) {
        notify(sub);
      }

      if (flags & reactiveFlags.mutable) {
        const subSubs = sub.subs;
        if (subSubs !== undefined) {
          currentLink = subSubs;
          const nextSub = currentLink.nextSub;
          if (nextSub !== undefined) {
            stack = { value: next, prev: stack };
            next = nextSub;
          }
          continue;
        }
      }

      if (next !== undefined) {
        currentLink = next;
        next = currentLink.nextSub;
        continue;
      }

      while (stack !== undefined) {
        const popped = stack.value;
        stack = stack.prev;
        if (popped !== undefined) {
          currentLink = popped;
          next = currentLink.nextSub;
          continue top;
        }
      }

      break;
    } while (true);
  }

  function checkDirty(startLink: Link, startSub: ReactiveNode): boolean {
    let currentLink = startLink;
    let sub = startSub;
    let stack: StackNode<Link> | undefined;
    let checkDepth = 0;
    let dirty = false;

    top: do {
      const dep = currentLink.dep;
      const flags = dep.flags;

      if (sub.flags & reactiveFlags.dirty) {
        dirty = true;
      } else if (
        (flags & (reactiveFlags.mutable | reactiveFlags.dirty)) ===
        (reactiveFlags.mutable | reactiveFlags.dirty)
      ) {
        const subs = dep.subs!;
        if (update(dep)) {
          if (subs.nextSub !== undefined) {
            shallowPropagate(subs);
          }
          dirty = true;
        }
      } else if (
        (flags & (reactiveFlags.mutable | reactiveFlags.pending)) ===
        (reactiveFlags.mutable | reactiveFlags.pending)
      ) {
        stack = { value: currentLink, prev: stack };
        currentLink = dep.deps!;
        sub = dep;
        checkDepth += 1;
        continue;
      }

      if (!dirty) {
        const nextDep = currentLink.nextDep;
        if (nextDep !== undefined) {
          currentLink = nextDep;
          continue;
        }
      }

      while (checkDepth > 0) {
        checkDepth -= 1;
        currentLink = stack!.value;
        stack = stack!.prev;
        if (dirty) {
          const subs = sub.subs!;
          if (update(sub)) {
            if (subs.nextSub !== undefined) {
              shallowPropagate(subs);
            }
            sub = currentLink.sub;
            continue;
          }
          dirty = false;
        } else {
          sub.flags &= ~reactiveFlags.pending;
        }
        sub = currentLink.sub;
        const nextDep = currentLink.nextDep;
        if (nextDep !== undefined) {
          currentLink = nextDep;
          continue top;
        }
      }

      return dirty && sub.flags !== reactiveFlags.none;
    } while (true);
  }

  return {
    link,
    unlink,
    propagate,
    checkDirty,
    shallowPropagate,
  };
}
