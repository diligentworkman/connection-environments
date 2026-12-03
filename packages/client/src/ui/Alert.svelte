<script lang="ts">
  import type { Snippet } from "svelte";

  type Props = {
    variant?: "danger" | "info";
    children: Snippet;
  };

  let { variant = "danger", children }: Props = $props();
</script>

<div
  role="alert"
  class={[
    "pointer-events-auto rounded-panel border px-md py-sm text-body shadow-subtle",
    variant === "danger"
      ? "border-danger-border bg-danger-surface text-danger"
      : "border-border bg-surface text-foreground",
  ]}
>
  {@render children()}
</div>
