<script lang="ts">
  import {
    createGraphSession,
  } from "@connection-environments/core/graph-session";
  import { onMount } from "svelte";
  import {
    colorScheme,
    cycleColorSchemeValue,
    syncColorSchemeAttribute,
  } from "#src/theme/index";
  import { GraphCanvas, seedPreviewNodes } from "./canvas/index.js";
  import { ExtensionFrames } from "./extensions/index.js";
  import { infoMessages } from "./messages.js";
  import { Button, FloatingBar } from "./ui/index.js";

  const graphSession = createGraphSession();
  seedPreviewNodes(graphSession);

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
  aria-label={infoMessages.workspaceLabel}
  class="fixed inset-0 bg-canvas text-left"
>
  <GraphCanvas {graphSession} />
  <div
    class="pointer-events-none fixed top-lg left-lg z-40 flex items-center gap-sm"
  >
    <FloatingBar ariaLabel={infoMessages.workspaceControlsLabel}>
      <Button
        onclick={handleCycleTheme}
        ariaLabel={infoMessages.switchColorThemeLabel}
      >
        {infoMessages.themeButtonText(colorSchemeState.value)}
      </Button>
      <Button
        onclick={() => extensionFrames.openNewWindow()}
        ariaLabel={infoMessages.newWindowLabel}
      >
        {infoMessages.newWindowButtonText}
      </Button>
    </FloatingBar>
  </div>
  <ExtensionFrames bind:this={extensionFrames} />
</main>
