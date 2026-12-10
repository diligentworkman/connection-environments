<script lang="ts">
  import { onMount } from "svelte";
  import {
    colorScheme,
    cycleColorSchemeValue,
    syncColorSchemeAttribute,
  } from "#src/theme/index";
  import { GraphCanvas } from "./canvas/index.js";
  import { ExtensionFrames } from "./extensions/index.js";
  import { infoMessages } from "./messages/index.js";
  import { Button, FloatingBar } from "./ui/index.js";

  let colorSchemeState = $state(colorScheme.get());
  let extensionFrames: ReturnType<typeof ExtensionFrames>;

  onMount(() => {
    const currentState = colorScheme.get();
    colorSchemeState = currentState;
    syncColorSchemeAttribute(currentState);

    return colorScheme.subscribe((nextState) => {
      colorSchemeState = nextState;
      syncColorSchemeAttribute(nextState);
    });
  });

  function handleCycleTheme() {
    colorScheme.set(cycleColorSchemeValue(colorSchemeState.value));
  }
</script>

<main
  aria-label={infoMessages.client.workspaceLabel}
  class="fixed inset-0 bg-canvas text-left"
>
  <GraphCanvas />
  <div
    class="pointer-events-none fixed top-lg left-lg z-40 flex items-center gap-sm"
  >
    <FloatingBar ariaLabel={infoMessages.client.workspaceControlsLabel}>
      <Button
        onclick={handleCycleTheme}
        ariaLabel={infoMessages.client.switchColorThemeLabel}
      >
        {infoMessages.client.themeButtonText(colorSchemeState.value)}
      </Button>
      <Button
        onclick={() => extensionFrames.openNewWindow()}
        ariaLabel={infoMessages.client.newWindowLabel}
      >
        {infoMessages.client.newWindowButtonText}
      </Button>
    </FloatingBar>
  </div>
  <ExtensionFrames bind:this={extensionFrames} />
</main>
