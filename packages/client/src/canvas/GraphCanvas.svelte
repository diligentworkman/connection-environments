<script lang="ts">
  import type { ThemeMode } from "@connection-environments/core/extension-protocol";
  import type { GraphSession } from "@connection-environments/core/graph-session";
  import { onMount } from "svelte";
  import { Alert } from "#src/ui/index";
  import { bindCanvasInteractions } from "./bind-canvas-interactions.js";
  import { createCanvasScene } from "./create-canvas-scene.js";
  import type { CanvasCursorState, CanvasScene } from "./types.js";
  import { resolveCanvasThemePalette } from "./utils.js";
  import { createDefaultViewport } from "./viewport.js";

  type Props = {
    graphSession: GraphSession;
    themeMode: ThemeMode;
  };

  let { graphSession, themeMode }: Props = $props();

  let canvasHost: HTMLDivElement;
  let activeScene: CanvasScene | null = null;
  let initializationError = $state<string | null>(null);
  let cursorState = $state<CanvasCursorState>({
    isSpacePressed: false,
    isPanning: false,
  });

  $effect(() => {
    const palette = resolveCanvasThemePalette(themeMode);
    activeScene?.setTheme(palette);
  });

  onMount(() => {
    const scene = createCanvasScene();
    activeScene = scene;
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
        initialTheme: resolveCanvasThemePalette(themeMode),
      });
      if (!initAttemptResult.success) {
        initializationError = initAttemptResult.error.message;

        return;
      }
      sceneReady = true;
    }
    void initialize();

    return () => {
      activeScene = null;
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
