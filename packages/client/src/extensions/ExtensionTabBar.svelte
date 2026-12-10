<script lang="ts">
  import { infoMessages } from "#src/messages/index";
  import type { ExtensionTab } from "./types.js";

  type Props = {
    tabs: Array<ExtensionTab>;
    activeTabId: string;
    onSelectTab: (tabId: string) => void;
    onCloseTab: (tabId: string) => void;
    onAddTab: () => void;
    onCloseWindow: () => void;
    onTabPointerDown: (
      event: PointerEvent & { currentTarget: HTMLElement },
      tab: ExtensionTab,
    ) => void;
  };

  let {
    tabs,
    activeTabId,
    onSelectTab,
    onCloseTab,
    onAddTab,
    onCloseWindow,
    onTabPointerDown,
  }: Props = $props();

  function getTabLabel(tab: ExtensionTab): string {
    return tab.kind === "extension"
      ? tab.packageName
      : infoMessages.extensions.newTabLabel;
  }
</script>

<div
  role="tablist"
  aria-label={infoMessages.extensions.tabsListLabel}
  class="no-scrollbar flex min-w-0 flex-1 items-center gap-xs overflow-x-auto"
>
  {#each tabs as tab, tabIndex (tab.id)}
    {@const isActive = tab.id === activeTabId}
    {@const duplicateCount =
      tab.kind === "extension"
        ? tabs.filter(
            (item) =>
              item.kind === "extension" && item.runtimeId === tab.runtimeId,
          ).length
        : 0}
    <div
      class={[
        "flex max-w-full shrink-0 items-center gap-xs rounded-control border px-sm py-xs transition-colors",
        isActive
          ? "border-line-strong bg-surface text-foreground"
          : "border-transparent bg-transparent text-muted-foreground hover:text-foreground",
      ]}
    >
      <button
        type="button"
        role="tab"
        aria-selected={isActive}
        onpointerdown={(event) => onTabPointerDown(event, tab)}
        onclick={() => onSelectTab(tab.id)}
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
        aria-label={infoMessages.extensions.closeTabLabel(getTabLabel(tab))}
        onclick={() => onCloseTab(tab.id)}
        class="cursor-pointer text-icon text-muted-foreground transition-colors hover:text-foreground"
      >
        &times;
      </button>
    </div>
  {/each}

  <button
    type="button"
    aria-label={infoMessages.extensions.newTabLabel}
    title={infoMessages.extensions.newTabLabel}
    onclick={onAddTab}
    class="shrink-0 cursor-pointer rounded-control border border-transparent px-sm py-xs text-icon text-muted-foreground transition-colors hover:border-line hover:bg-surface hover:text-foreground"
  >
    +
  </button>
</div>

<button
  type="button"
  aria-label={infoMessages.extensions.closeWindowLabel}
  title={infoMessages.extensions.closeWindowLabel}
  onclick={onCloseWindow}
  class="shrink-0 cursor-pointer rounded-control border border-transparent px-sm py-xs text-icon text-muted-foreground transition-colors hover:border-danger-line hover:bg-danger-surface hover:text-danger"
>
  &times;
</button>
