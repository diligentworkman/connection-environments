<script lang="ts">
  import { bindDrag, dragThreshold } from "@ui-sdk/core";
  import { onMount, untrack } from "svelte";
  import type { Snippet } from "svelte";
  import { clampPanelBox, computePanelBox } from "./panel-geometry.js";
  import type { PanelBox, PanelHandle } from "./types.js";

  type Props = {
    title: string;
    subtitle?: string;
    initialBox: PanelBox;
    minWidth?: number;
    minHeight?: number;
    zIndex?: number;
    dataWindowId?: string;
    isDropTarget?: boolean;
    isPointerShieldActive?: boolean;
    onFocus?: () => void;
    header?: Snippet;
    children: Snippet;
  };

  const viewportPadding = 16;

  let {
    title,
    subtitle,
    initialBox,
    minWidth = 280,
    minHeight = 200,
    zIndex = 10,
    dataWindowId,
    isDropTarget = false,
    isPointerShieldActive = false,
    onFocus,
    header,
    children,
  }: Props = $props();

  let panelElement: HTMLElement;
  let box = $state<PanelBox>(untrack(() => ({ ...initialBox })));
  let isInteracting = $state(false);
  let stopActiveDrag: (() => void) | null = null;

  function getViewportBounds() {
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      padding: viewportPadding,
    };
  }

  function startInteraction(
    event: PointerEvent & { currentTarget: HTMLElement },
    handle: PanelHandle,
  ) {
    if (event.button !== 0) {
      return;
    }
    onFocus?.();
    if (
      handle === "move" &&
      event.target instanceof Element &&
      event.target.closest("button")
    ) {
      return;
    }
    stopActiveDrag?.();

    const startBox = { ...box };
    const startX = event.clientX;
    const startY = event.clientY;
    isInteracting = true;

    stopActiveDrag = bindDrag(event.currentTarget, event, {
      threshold: handle === "move" ? dragThreshold : 0,
      cancelOnEscape: true,
      onMove(sample) {
        box = computePanelBox({
          startBox,
          handle,
          dx: sample.x - startX,
          dy: sample.y - startY,
          bounds: getViewportBounds(),
          minWidth,
          minHeight,
        });
      },
      onEnd(_endEvent, canceled) {
        isInteracting = false;
        stopActiveDrag = null;
        if (canceled) {
          box = startBox;
        }
      },
    });
  }

  $effect(() => {
    if (!panelElement) {
      return;
    }
    panelElement.style.left = `${box.x}px`;
    panelElement.style.top = `${box.y}px`;
    panelElement.style.width = `${box.width}px`;
    panelElement.style.height = `${box.height}px`;
    panelElement.style.zIndex = String(zIndex);
  });

  onMount(() => {
    function handleWindowResize() {
      box = clampPanelBox({
        box,
        bounds: getViewportBounds(),
        minWidth,
        minHeight,
      });
    }
    window.addEventListener("resize", handleWindowResize);

    return () => {
      window.removeEventListener("resize", handleWindowResize);
      stopActiveDrag?.();
    };
  });
</script>

<div
  bind:this={panelElement}
  role="dialog"
  aria-label={title}
  tabindex="-1"
  data-window-id={dataWindowId}
  onpointerdown={() => onFocus?.()}
  class={[
    "pointer-events-auto fixed flex flex-col overflow-hidden rounded-panel border bg-surface shadow-floating transition-colors",
    isDropTarget ? "border-accent" : "border-border",
  ]}
>
  <header
    role="presentation"
    onpointerdown={(event) => startInteraction(event, "move")}
    class="flex cursor-grab items-center justify-between gap-sm border-b border-border bg-surface-elevated px-sm py-xs text-ui select-none active:cursor-grabbing"
  >
    {#if header}
      {@render header()}
    {:else}
      <span class="truncate px-xs py-xs font-medium text-foreground">
        {title}
      </span>
      {#if subtitle}
        <span class="shrink-0 px-xs font-mono text-muted-foreground">
          {subtitle}
        </span>
      {/if}
    {/if}
  </header>

  <div class="relative flex min-h-0 flex-1 flex-col">
    {@render children()}
    {#if isInteracting || isPointerShieldActive}
      <div class="absolute inset-0"></div>
    {/if}
  </div>

  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "n")}
    class="absolute inset-x-sm top-0 h-xs cursor-ns-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "s")}
    class="absolute inset-x-sm bottom-0 h-xs cursor-ns-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "w")}
    class="absolute inset-y-sm left-0 w-xs cursor-ew-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "e")}
    class="absolute inset-y-sm right-0 w-xs cursor-ew-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "nw")}
    class="absolute top-0 left-0 h-sm w-sm cursor-nwse-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "ne")}
    class="absolute top-0 right-0 h-sm w-sm cursor-nesw-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "sw")}
    class="absolute bottom-0 left-0 h-sm w-sm cursor-nesw-resize"
  ></div>
  <div
    aria-hidden="true"
    onpointerdown={(event) => startInteraction(event, "se")}
    class="absolute right-0 bottom-0 h-sm w-sm cursor-nwse-resize"
  ></div>
</div>
