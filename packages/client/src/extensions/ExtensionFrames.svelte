<script lang="ts">
  import { bindDrag, dragThreshold } from "@ui-sdk/core";
  import { onMount } from "svelte";
  import Alert from "../ui/Alert.svelte";
  import Panel from "../ui/Panel.svelte";
  import {
    extensionIframeSandbox,
    loadExtensionRegistry,
  } from "./index.js";
  import type {
    ExtensionDescriptor,
    ExtensionRegistryLoadReport,
    ExtensionTab,
    ExtensionWindow,
  } from "./types.js";
  import {
    addPickerTabToWindow,
    assignExtensionToTab,
    closeExtensionWindow,
    closeWindowTab,
    createInitialExtensionWindows,
    createNewExtensionWindow,
    detachTabAtPosition,
    moveTabBetweenWindows,
    selectWindowTab,
  } from "./window-state.js";

  type DraggedTabState = {
    sourceWindowId: string;
    tabId: string;
    label: string;
    x: number;
    y: number;
    targetWindowId: string | null;
  };

  const baseWindowZIndex = 10;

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

  function getTabLabel(tab: ExtensionTab): string {
    return tab.kind === "extension" ? tab.packageName : "New Tab";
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
    };
  });
</script>

{#if registryError || entryFailures.length > 0}
  <aside
    aria-label="Extension errors"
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

{#each windows as windowItem (windowItem.id)}
  {@const activeTab = windowItem.tabs.find(
    (tab) => tab.id === windowItem.activeTabId,
  )}
  <Panel
    title={activeTab ? getTabLabel(activeTab) : "Extensions"}
    initialBox={windowItem.box}
    zIndex={getWindowZIndex(windowItem.id)}
    dataWindowId={windowItem.id}
    isDropTarget={draggedTab?.targetWindowId === windowItem.id}
    isPointerShieldActive={draggedTab !== null}
    onFocus={() => bringToFront(windowItem.id)}
  >
    {#snippet header()}
      <div
        role="tablist"
        aria-label="Extension tabs"
        class="no-scrollbar flex min-w-0 flex-1 items-center gap-xs overflow-x-auto"
      >
        {#each windowItem.tabs as tab, tabIndex (tab.id)}
          {@const isActive = tab.id === windowItem.activeTabId}
          {@const duplicateCount =
            tab.kind === "extension"
              ? windowItem.tabs.filter(
                  (item) =>
                    item.kind === "extension" &&
                    item.runtimeId === tab.runtimeId,
                ).length
              : 0}
          <div
            class={[
              "flex max-w-full shrink-0 items-center gap-xs rounded-control border px-sm py-xs transition-colors",
              isActive
                ? "border-border-strong bg-surface text-foreground"
                : "border-transparent bg-transparent text-muted-foreground hover:text-foreground",
            ]}
          >
            <button
              type="button"
              role="tab"
              aria-selected={isActive}
              onpointerdown={(event) =>
                handleTabPointerDown(event, windowItem.id, tab)}
              onclick={() => handleSelectTab(windowItem.id, tab.id)}
              class="cursor-pointer truncate font-medium"
            >
              {getTabLabel(tab)}
              {#if duplicateCount > 1}
                <span class="font-mono text-muted-foreground">
                  #{tabIndex + 1}
                </span>
              {/if}
            </button>
            <button
              type="button"
              aria-label={`Close ${getTabLabel(tab)} tab`}
              onclick={() => handleCloseTab(windowItem.id, tab.id)}
              class="cursor-pointer text-icon text-muted-foreground transition-colors hover:text-foreground"
            >
              ×
            </button>
          </div>
        {/each}

        <button
          type="button"
          aria-label="New tab"
          title="New tab"
          onclick={() => handleAddTab(windowItem.id)}
          class="shrink-0 cursor-pointer rounded-control border border-transparent px-sm py-xs text-icon text-muted-foreground transition-colors hover:border-border hover:bg-surface hover:text-foreground"
        >
          +
        </button>
      </div>

      <button
        type="button"
        aria-label="Close window"
        title="Close window"
        onclick={() => handleCloseWindow(windowItem.id)}
        class="shrink-0 cursor-pointer rounded-control border border-transparent px-sm py-xs text-icon text-muted-foreground transition-colors hover:border-danger-border hover:bg-danger-surface hover:text-danger"
      >
        ×
      </button>
    {/snippet}

    {#each windowItem.tabs as tab (tab.id)}
      {#if tab.kind === "extension"}
        <iframe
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
        <div
          class={[
            "flex min-h-0 flex-1 flex-col gap-md overflow-y-auto bg-canvas p-lg",
            tab.id !== windowItem.activeTabId && "hidden",
          ]}
        >
          <p class="text-ui font-medium text-muted-foreground">
            Choose an extension
          </p>
          {#if extensions.length === 0}
            <p class="text-body text-muted-foreground">
              No extensions available.
            </p>
          {:else}
            <div class="flex flex-col gap-sm">
              {#each extensions as extension (extension.runtimeId)}
                <button
                  type="button"
                  onclick={() =>
                    handleAssignExtension(windowItem.id, tab.id, extension)}
                  class="flex cursor-pointer items-center justify-between gap-sm rounded-control border border-border bg-surface px-md py-sm text-left transition-colors hover:border-border-strong hover:bg-surface-elevated"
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
      {/if}
    {/each}
  </Panel>
{/each}

{#if draggedTab}
  <div
    bind:this={dragGhostElement}
    class="pointer-events-none fixed z-50 rounded-control border border-accent bg-surface px-sm py-xs text-ui font-medium text-foreground shadow-floating"
  >
    {draggedTab.label}
  </div>
{/if}
