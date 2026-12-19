<script lang="ts">
  import {
    createGraphSession,
  } from "@connection-environments/core/graph-session";
  import { onMount } from "svelte";
  import {
    createCommandRegistry,
    createGraphCommands,
    graphCommandIds,
  } from "#src/commands/index";
  import {
    bindKeybindings,
    defaultGraphKeybindings,
    formatPrimaryShortcut,
  } from "#src/keybindings/index";
  import {
    colorScheme,
    cycleColorSchemeValue,
    resolveThemeMode,
    syncColorSchemeAttribute,
  } from "#src/theme/index";
  import { GraphCanvas } from "./canvas/index.js";
  import { ExtensionFrames } from "./extensions/index.js";
  import { infoMessages } from "./messages.js";
  import { Button, FloatingBar } from "./ui/index.js";

  const graphSession = createGraphSession();

  const commandRegistry = createCommandRegistry(
    createGraphCommands(graphSession),
  );
  const toolbarCommandIds = [
    graphCommandIds.undo,
    graphCommandIds.redo,
    graphCommandIds.deleteSelected,
  ] as const;

  function buildToolbarItems() {
    return toolbarCommandIds.flatMap((commandId) => {
      const command = commandRegistry.get(commandId);
      if (!command) {
        return [];
      }
      const shortcut = formatPrimaryShortcut({
        commandId,
        bindings: defaultGraphKeybindings,
      });

      return [
        {
          id: command.id,
          label: command.label,
          title: shortcut ? `${command.label} (${shortcut})` : command.label,
          enabled: command.isEnabled(),
        },
      ];
    });
  }

  let toolbarItems = $state(buildToolbarItems());
  let colorSchemeState = $state(colorScheme.get());
  const themeMode = $derived(resolveThemeMode(colorSchemeState));
  let extensionFrames: ReturnType<typeof ExtensionFrames>;

  onMount(() => {
    const currentState = colorScheme.get();
    colorSchemeState = currentState;
    syncColorSchemeAttribute(currentState);
    toolbarItems = buildToolbarItems();

    const unsubscribeColorScheme = colorScheme.subscribe((nextState) => {
      colorSchemeState = nextState;
      syncColorSchemeAttribute(nextState);
    });
    const unsubscribeGraphSession = graphSession.subscribe(() => {
      toolbarItems = buildToolbarItems();
    });
    const unbindKeybindings = bindKeybindings({
      registry: commandRegistry,
      bindings: defaultGraphKeybindings,
    });

    return () => {
      unsubscribeColorScheme();
      unsubscribeGraphSession();
      unbindKeybindings();
    };
  });

  function handleCycleTheme() {
    colorScheme.set(cycleColorSchemeValue(colorSchemeState.value));
  }
</script>

<main
  aria-label={infoMessages.workspaceLabel}
  class="fixed inset-0 bg-canvas text-left"
>
  <GraphCanvas {graphSession} {themeMode} />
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
    <FloatingBar ariaLabel={infoMessages.graphControlsLabel}>
      {#each toolbarItems as item (item.id)}
        <Button
          disabled={!item.enabled}
          title={item.title}
          ariaLabel={item.label}
          onclick={() => commandRegistry.run(item.id)}
        >
          {item.label}
        </Button>
      {/each}
    </FloatingBar>
  </div>
  <ExtensionFrames bind:this={extensionFrames} {graphSession} {themeMode} />
</main>
