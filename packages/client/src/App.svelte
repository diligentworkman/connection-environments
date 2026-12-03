<script lang="ts">
  import { onMount } from "svelte";
  import {
    colorScheme,
    cycleColorSchemeValue,
    syncColorSchemeAttribute,
  } from "#src/theme/index";
  import GraphCanvas from "./canvas/GraphCanvas.svelte";
  import ExtensionFrames from "./extensions/ExtensionFrames.svelte";
  import Button from "./ui/Button.svelte";
  import FloatingBar from "./ui/FloatingBar.svelte";

  let colorSchemeState = $state(colorScheme.get());
  let extensionFrames: ExtensionFrames;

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

<main aria-label="Graph workspace" class="fixed inset-0 bg-canvas text-left">
  <GraphCanvas />
  <div
    class="pointer-events-none fixed top-lg left-lg z-40 flex items-center gap-sm"
  >
    <FloatingBar ariaLabel="Workspace controls">
      <Button onclick={handleCycleTheme} ariaLabel="Switch color theme">
        Theme: {colorSchemeState.value}
      </Button>
      <Button
        onclick={() => extensionFrames.openNewWindow()}
        ariaLabel="New floating window"
      >
        New Window
      </Button>
    </FloatingBar>
  </div>
  <ExtensionFrames bind:this={extensionFrames} />
</main>
