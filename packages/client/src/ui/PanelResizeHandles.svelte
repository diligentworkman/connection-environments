<script lang="ts">
  import type { PanelHandle } from "./types.js";

  type Props = {
    onResizeStart: (
      event: PointerEvent & { currentTarget: HTMLElement },
      handle: PanelHandle,
    ) => void;
  };

  let { onResizeStart }: Props = $props();
</script>

<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "n")}
  class="absolute inset-x-sm top-0 h-xs cursor-ns-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "s")}
  class="absolute inset-x-sm bottom-0 h-xs cursor-ns-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "w")}
  class="absolute inset-y-sm left-0 w-xs cursor-ew-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "e")}
  class="absolute inset-y-sm right-0 w-xs cursor-ew-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "nw")}
  class="absolute top-0 left-0 h-sm w-sm cursor-nwse-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "ne")}
  class="absolute top-0 right-0 h-sm w-sm cursor-nesw-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "sw")}
  class="absolute bottom-0 left-0 h-sm w-sm cursor-nesw-resize"
></div>
<div
  aria-hidden="true"
  onpointerdown={(event) => onResizeStart(event, "se")}
  class="absolute right-0 bottom-0 h-sm w-sm cursor-nwse-resize"
></div>
