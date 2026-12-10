<script lang="ts">
  import { infoMessages } from "#src/messages/index";
  import type { ExtensionDescriptor } from "./types.js";

  type Props = {
    extensions: Array<ExtensionDescriptor>;
    hidden: boolean;
    onSelect: (extension: ExtensionDescriptor) => void;
  };

  let { extensions, hidden, onSelect }: Props = $props();
</script>

<div
  class={[
    "flex min-h-0 flex-1 flex-col gap-md overflow-y-auto bg-canvas p-lg",
    hidden && "hidden",
  ]}
>
  <p class="text-ui font-medium text-muted-foreground">
    {infoMessages.extensions.chooseExtensionHeading}
  </p>
  {#if extensions.length === 0}
    <p class="text-body text-muted-foreground">
      {infoMessages.extensions.noExtensionsAvailable}
    </p>
  {:else}
    <div class="flex flex-col gap-sm">
      {#each extensions as extension (extension.runtimeId)}
        <button
          type="button"
          onclick={() => onSelect(extension)}
          class="flex cursor-pointer items-center justify-between gap-sm rounded-control border border-line bg-surface px-md py-sm text-left transition-colors hover:border-line-strong hover:bg-surface-elevated"
        >
          <span class="truncate text-body font-medium text-foreground">
            {extension.packageName}
          </span>
          <span class="shrink-0 font-mono text-ui text-muted-foreground">
            v{extension.packageVersion}
          </span>
        </button>
      {/each}
    </div>
  {/if}
</div>
