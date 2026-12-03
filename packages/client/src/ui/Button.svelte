<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    type?: "button" | "submit" | "reset";
    ariaLabel?: string;
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
  };

  let { type = "button", ariaLabel, onclick, children }: Props = $props();
</script>

<button
  {type}
  aria-label={ariaLabel}
  {onclick}
  class="inline-flex cursor-pointer items-center gap-xs rounded-control border border-border bg-surface-elevated px-sm py-xs text-ui font-medium text-foreground transition-colors hover:border-border-strong"
>
  {@render children()}
</button>
