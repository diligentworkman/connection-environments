<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    type?: "button" | "submit" | "reset";
    ariaLabel?: string;
    disabled?: boolean;
    title?: string;
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
  };

  let {
    type = "button",
    ariaLabel,
    disabled = false,
    title,
    onclick,
    children,
  }: Props = $props();
</script>

<button
  {type}
  {disabled}
  {title}
  aria-label={ariaLabel}
  {onclick}
  class="inline-flex cursor-pointer items-center gap-xs rounded-control border border-line bg-surface-elevated px-sm py-xs text-ui font-medium text-foreground transition-colors hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-50"
>
  {@render children()}
</button>
