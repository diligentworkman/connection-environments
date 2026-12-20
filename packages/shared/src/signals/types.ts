export type ReactiveNode = {
  deps?: Link;
  depsTail?: Link;
  subs?: Link;
  subsTail?: Link;
  flags: number;
};

export type Link = {
  version: number;
  dep: ReactiveNode;
  sub: ReactiveNode;
  prevSub?: Link;
  nextSub?: Link;
  prevDep?: Link;
  nextDep?: Link;
};

export type StackNode<T> = {
  value: T;
  prev?: StackNode<T>;
};

export type ReactiveSystemHooks = {
  update: (node: ReactiveNode) => boolean;
  notify: (node: ReactiveNode) => void;
  watched?: (node: ReactiveNode) => void;
  unwatched: (node: ReactiveNode) => void;
};

export type ReactiveSystem = {
  link: (dep: ReactiveNode, sub: ReactiveNode, version: number) => void;
  unlink: (link: Link, sub?: ReactiveNode) => Link | undefined;
  propagate: (link: Link, innerWrite: boolean) => void;
  checkDirty: (link: Link, sub: ReactiveNode) => boolean;
  shallowPropagate: (link: Link) => void;
};

export type SignalOptions = {
  name?: string;
  watched?: () => void;
  unwatched?: () => void;
};

export type StateSignal<T> = {
  readonly name?: string;
  get: () => T;
  set: (value: T) => void;
  peek: () => T;
  mutate: (fn: () => void) => void;
  subscribe: (listener: (value: T) => void) => () => void;
  value: T;
};

export type MemoSignal<T> = {
  readonly name?: string;
  get: () => T;
  peek: () => T;
  subscribe: (listener: (value: T) => void) => () => void;
  readonly value: T;
};

export type EffectTiming = "sync" | "micro" | "macro";

export type EffectTimingStrategy = "first" | "subsequent" | "all";

export type EffectOptions = {
  name?: string;
  deps?: () => unknown;
  defer?: boolean;
  timing?: EffectTiming;
  timingStrategy?: EffectTimingStrategy;
};

export type EffectCleanup = () => void;

export type EffectCallback = () => void | EffectCleanup;

export type EffectHandle = {
  readonly name?: string;
  dispose: () => void;
};

export type EffectScopeHandle = {
  dispose: () => void;
};

export type StateNode<T> = ReactiveNode & {
  kind: "state";
  currentValue: T;
  pendingValue: T;
  version: number;
  syncedVersion: number;
  name?: string;
  watched?: () => void;
  unwatched?: () => void;
};

export type MemoNode<T> = ReactiveNode & {
  kind: "memo";
  value: T | undefined;
  hasValue: boolean;
  hasError: boolean;
  error: unknown;
  getter: (previousValue?: T) => T;
  name?: string;
  watched?: () => void;
  unwatched?: () => void;
};

export type EffectNode = ReactiveNode & {
  kind: "effect";
  fn?: EffectCallback;
  cleanup?: EffectCleanup;
  name?: string;
  scheduler?: (callback: () => void) => void;
  scheduled: boolean;
  disposed: boolean;
};

export type EffectScopeNode = ReactiveNode & {
  kind: "scope";
  disposed: boolean;
};

export type InternalReactiveNode =
  | StateNode<unknown>
  | MemoNode<unknown>
  | EffectNode
  | EffectScopeNode;
