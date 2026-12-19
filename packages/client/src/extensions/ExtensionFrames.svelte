<script lang="ts">
  import type { ThemeMode } from "@connection-environments/core/extension-protocol";
  import type { GraphSession } from "@connection-environments/core/graph-session";
  import { bindDrag, dragThreshold } from "@ui-sdk/core";
  import { onMount } from "svelte";
  import type { Action } from "svelte/action";
  import {
    createExtensionHostBridge,
    type ExtensionHostBridge,
  } from "#src/extension-bridge/index";
  import { infoMessages } from "./messages.js";
  import { Alert, Panel } from "#src/ui/index";
  import { extensionIframeSandbox } from "./constants.js";
  import ExtensionPicker from "./ExtensionPicker.svelte";
  import ExtensionTabBar from "./ExtensionTabBar.svelte";
  import { loadExtensionRegistry } from "./load-extension-registry.js";
  import {
    addPickerTabToWindow,
    assignExtensionToTab,
    closeWindowTab,
    detachTabAtPosition,
    moveTabBetweenWindows,
    selectWindowTab,
  } from "./tab-actions.js";
  import type {
    ExtensionDescriptor,
    ExtensionFrameTab,
    ExtensionRegistryLoadReport,
    ExtensionTab,
    ExtensionWindow,
  } from "./types.js";
  import {
    closeExtensionWindow,
    createInitialExtensionWindows,
    createNewExtensionWindow,
  } from "./window-actions.js";
  import { getTabLabel } from "./utils.js";

  type DraggedTabState = {
    sourceWindowId: string;
    tabId: string;
    label: string;
    x: number;
    y: number;
    targetWindowId: string | null;
  };

  type Props = {
    graphSession: GraphSession;
    themeMode: ThemeMode;
  };

  let { graphSession, themeMode }: Props = $props();

  let hostBridge: ExtensionHostBridge | undefined;

  function getHostBridge(): ExtensionHostBridge {
    if (!hostBridge) {
      hostBridge = createExtensionHostBridge({
        graphSession,
        initialTheme: themeMode,
      });
    }

    return hostBridge;
  }

  $effect(() => {
    const nextTheme = themeMode;
    hostBridge?.setTheme(nextTheme);
  });

  const attachExtensionBridge: Action<HTMLIFrameElement, ExtensionFrameTab> = (
    iframe,
    initialTab,
  ) => {
    let activeTab = initialTab;
    let detach = getHostBridge().attachFrame({
      iframe,
      extensionId: activeTab.packageName,
      expectedOrigin: new URL(activeTab.entryUrl).origin,
    });

    return {
      update(nextTab) {
        if (
          nextTab.packageName === activeTab.packageName &&
          nextTab.entryUrl === activeTab.entryUrl
        ) {
          return;
        }
        activeTab = nextTab;
        detach();
        detach = getHostBridge().attachFrame({
          iframe,
          extensionId: nextTab.packageName,
          expectedOrigin: new URL(nextTab.entryUrl).origin,
        });
      },
      destroy() {
        detach();
      },
    };
  };

  const baseWindowZIndex = 1;

  let extensions = $state<Array<ExtensionDescriptor>>([]);
  let registryError = $state<string | null>(null);
  let entryFailures = $state<ExtensionRegistryLoadReport["failures"]>([]);
  let windows = $state<Array<ExtensionWindow>>([]);
  let windowStack = $state<Array<string>>([]);
  let draggedTab = $state<DraggedTabState | null>(null);
  let dragGhostElement = $state<HTMLDivElement | null>(null);
  let stopTabDrag: (() => void) | null = null;

  export function openNewWindow() {
    const result = createNewExtensionWindow({
      windows,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
    windows = result.windows;
    bringToFront(result.windowId);
  }

  function bringToFront(windowId: string) {
    if (windowStack.at(-1) === windowId) {
      return;
    }
    windowStack = [...windowStack.filter((id) => id !== windowId), windowId];
  }

  function getWindowZIndex(windowId: string): number {
    const stackIndex = windowStack.indexOf(windowId);

    return baseWindowZIndex + (stackIndex === -1 ? 0 : stackIndex + 1);
  }

  function findWindowIdAtPoint(x: number, y: number): string | null {
    const elements = document.elementsFromPoint(x, y);
    for (const element of elements) {
      const panel = element.closest("[data-window-id]");
      const windowId = panel?.getAttribute("data-window-id");
      if (windowId) {
        return windowId;
      }
    }

    return null;
  }

  function handleCloseWindow(windowId: string) {
    windows = closeExtensionWindow({ windows, windowId });
    windowStack = windowStack.filter((id) => id !== windowId);
  }

  function handleAddTab(windowId: string) {
    windows = addPickerTabToWindow({ windows, windowId });
    bringToFront(windowId);
  }

  function handleAssignExtension(
    windowId: string,
    tabId: string,
    extension: ExtensionDescriptor,
  ) {
    windows = assignExtensionToTab({ windows, windowId, tabId, extension });
    bringToFront(windowId);
  }

  function handleSelectTab(windowId: string, tabId: string) {
    windows = selectWindowTab({ windows, windowId, tabId });
    bringToFront(windowId);
  }

  function handleCloseTab(windowId: string, tabId: string) {
    windows = closeWindowTab({ windows, windowId, tabId });
    windowStack = windowStack.filter((id) =>
      windows.some((windowItem) => windowItem.id === id),
    );
  }

  function handleTabPointerDown(
    event: PointerEvent & { currentTarget: HTMLElement },
    windowId: string,
    tab: ExtensionTab,
  ) {
    if (event.button !== 0) {
      return;
    }
    stopTabDrag?.();

    const label = getTabLabel(tab);
    stopTabDrag = bindDrag(event.currentTarget, event, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart() {
        draggedTab = {
          sourceWindowId: windowId,
          tabId: tab.id,
          label,
          x: event.clientX,
          y: event.clientY,
          targetWindowId: null,
        };
      },
      onMove(sample) {
        const hitWindowId = findWindowIdAtPoint(sample.x, sample.y);
        draggedTab = {
          sourceWindowId: windowId,
          tabId: tab.id,
          label,
          x: sample.x,
          y: sample.y,
          targetWindowId: hitWindowId !== windowId ? hitWindowId : null,
        };
      },
      onEnd(endEvent, canceled) {
        const activeDrag = draggedTab;
        draggedTab = null;
        stopTabDrag = null;
        if (canceled || !activeDrag) {
          return;
        }
        const hitWindowId = findWindowIdAtPoint(
          endEvent.clientX,
          endEvent.clientY,
        );
        if (hitWindowId && hitWindowId !== activeDrag.sourceWindowId) {
          windows = moveTabBetweenWindows({
            windows,
            sourceWindowId: activeDrag.sourceWindowId,
            targetWindowId: hitWindowId,
            tabId: activeDrag.tabId,
          });
          windowStack = windowStack.filter((id) =>
            windows.some((windowItem) => windowItem.id === id),
          );
          bringToFront(hitWindowId);

          return;
        }
        if (!hitWindowId) {
          const result = detachTabAtPosition({
            windows,
            sourceWindowId: activeDrag.sourceWindowId,
            tabId: activeDrag.tabId,
            x: endEvent.clientX,
            y: endEvent.clientY,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
          });
          windows = result.windows;
          if (result.windowId) {
            bringToFront(result.windowId);
          }
        }
      },
    });
  }

  $effect(() => {
    if (!dragGhostElement || !draggedTab) {
      return;
    }
    dragGhostElement.style.left = `${draggedTab.x + 12}px`;
    dragGhostElement.style.top = `${draggedTab.y + 12}px`;
  });

  onMount(() => {
    const abortController = new AbortController();
    let disposed = false;

    async function loadExtensions() {
      const registryLoadAttemptResult = await loadExtensionRegistry({
        input: {
          appOrigin: window.location.origin,
          signal: abortController.signal,
        },
        dependencies: {},
      });
      if (disposed) {
        return;
      }
      if (!registryLoadAttemptResult.success) {
        registryError = registryLoadAttemptResult.error.message;
        extensions = [];
        entryFailures = [];
        windows = [];
        windowStack = [];

        return;
      }
      registryError = null;
      extensions = registryLoadAttemptResult.value.extensions;
      entryFailures = registryLoadAttemptResult.value.failures;
      windows = createInitialExtensionWindows({
        extensions,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      });
      windowStack = windows.map((windowItem) => windowItem.id);
    }
    void loadExtensions();

    return () => {
      disposed = true;
      abortController.abort();
      stopTabDrag?.();
      hostBridge?.destroy();
      hostBridge = undefined;
    };
  });
</script>

{#if registryError || entryFailures.length > 0}
  <aside
    aria-label={infoMessages.errorsRegionLabel}
    class="pointer-events-none fixed top-lg right-lg z-50 flex w-panel max-w-full flex-col gap-md"
  >
    {#if registryError}
      <Alert>{registryError}</Alert>
    {/if}

    {#if entryFailures.length > 0}
      <Alert>
        <ul class="list-disc pl-lg">
          {#each entryFailures as failure (failure.entryIndex)}
            <li>{failure.error.message}</li>
          {/each}
        </ul>
      </Alert>
    {/if}
  </aside>
{/if}

<div class="pointer-events-none fixed inset-0 isolate z-10">
  {#each windows as windowItem (windowItem.id)}
    {@const activeTab = windowItem.tabs.find(
      (tab) => tab.id === windowItem.activeTabId,
    )}
    <Panel
      title={activeTab
        ? getTabLabel(activeTab)
        : infoMessages.defaultWindowTitle}
      initialBox={windowItem.box}
      zIndex={getWindowZIndex(windowItem.id)}
      dataWindowId={windowItem.id}
      isDropTarget={draggedTab?.targetWindowId === windowItem.id}
      isPointerShieldActive={draggedTab !== null}
      onFocus={() => bringToFront(windowItem.id)}
    >
      {#snippet header()}
        <ExtensionTabBar
          tabs={windowItem.tabs}
          activeTabId={windowItem.activeTabId}
          onSelectTab={(tabId) => handleSelectTab(windowItem.id, tabId)}
          onCloseTab={(tabId) => handleCloseTab(windowItem.id, tabId)}
          onAddTab={() => handleAddTab(windowItem.id)}
          onCloseWindow={() => handleCloseWindow(windowItem.id)}
          onTabPointerDown={(event, tab) =>
            handleTabPointerDown(event, windowItem.id, tab)}
        />
      {/snippet}

      {#each windowItem.tabs as tab (tab.id)}
        {#if tab.kind === "extension"}
          <iframe
            use:attachExtensionBridge={tab}
            class={[
              "min-h-0 w-full flex-1 border-none bg-canvas",
              tab.id !== windowItem.activeTabId && "hidden",
            ]}
            src={tab.entryUrl}
            title={tab.packageName}
            sandbox={extensionIframeSandbox}
            referrerpolicy="no-referrer"
          ></iframe>
        {:else}
          <ExtensionPicker
            {extensions}
            hidden={tab.id !== windowItem.activeTabId}
            onSelect={(extension) =>
              handleAssignExtension(windowItem.id, tab.id, extension)}
          />
        {/if}
      {/each}
    </Panel>
  {/each}
</div>

{#if draggedTab}
  <div
    bind:this={dragGhostElement}
    class="pointer-events-none fixed z-50 rounded-control border border-accent bg-surface px-sm py-xs text-ui font-medium text-foreground shadow-floating"
  >
    {draggedTab.label}
  </div>
{/if}
