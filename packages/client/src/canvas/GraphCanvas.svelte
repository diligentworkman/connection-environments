<script lang="ts">
  import type { GraphSession } from "@connection-environments/core/graph-session";
  import { onMount } from "svelte";
  import { Alert } from "#src/ui/index";
  import { bindCanvasInteractions } from "./bind-canvas-interactions.js";
  import { createCanvasScene } from "./create-canvas-scene.js";
  import type { CanvasCursorState } from "./types.js";
  import { createDefaultViewport } from "./viewport.js";

  type Props = {
    graphSession: GraphSession;
  };

  let { graphSession }: Props = $props();

  let canvasHost: HTMLDivElement;
  let initializationError = $state<string | null>(null);
  let cursorState = $state<CanvasCursorState>({
    isSpacePressed: false,
    isPanning: false,
  });

  onMount(() => {
    const scene = createCanvasScene();
    const initialViewport = createDefaultViewport();
    let sceneReady = false;

    const unsubscribeSession = graphSession.subscribe((event) => {
      if (!sceneReady) {
        return;
      }
      if (event.kind === "selectionChanged") {
        scene.syncSelection(graphSession);
      } else {
        const syncAttemptResult = scene.syncGraph({
          graphSession,
          rebuildAll: event.kind === "definitionsChanged",
        });
        if (!syncAttemptResult.success) {
          initializationError = syncAttemptResult.error.message;
        }
      }
    });

    const unbindInteractions = bindCanvasInteractions({
      host: canvasHost,
      graphSession,
      scene,
      initialViewport,
      isReady: () => sceneReady,
      onCursorChange: (nextState) => {
        cursorState = nextState;
      },
    });

    async function initialize() {
      const initAttemptResult = await scene.init({
        host: canvasHost,
        graphSession,
        initialViewport,
      });
      if (!initAttemptResult.success) {
        initializationError = initAttemptResult.error.message;

        return;
      }
      sceneReady = true;
    }
    void initialize();

    return () => {
      unsubscribeSession();
      unbindInteractions();
      scene.destroy();
    };
  });
</script>

<div
  bind:this={canvasHost}
  class={[
    "h-full w-full touch-none select-none",
    cursorState.isPanning
      ? "cursor-grabbing"
      : cursorState.isSpacePressed
        ? "cursor-grab"
        : "cursor-default",
  ]}
></div>
{#if initializationError}
  <div class="pointer-events-none fixed bottom-lg left-lg z-40">
    <Alert>{initializationError}</Alert>
  </div>
{/if}
