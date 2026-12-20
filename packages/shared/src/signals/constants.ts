export const reactiveFlags = {
  none: 0,
  mutable: 1,
  watching: 2,
  recursedCheck: 4,
  recursed: 8,
  dirty: 16,
  pending: 32,
  hasChildEffect: 64,
} as const;

export const effectLimits = {
  maxCycles: 100,
} as const;
