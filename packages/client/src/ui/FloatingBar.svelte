<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    ariaLabel: string;
    children: Snippet;
  };

  let { ariaLabel, children }: Props = $props();
</script>

<div
  role="toolbar"
  aria-label={ariaLabel}
  class="pointer-events-auto flex items-center gap-xs rounded-panel border border-border bg-surface px-sm py-xs shadow-floating"
>
  {@render children()}
</div>
