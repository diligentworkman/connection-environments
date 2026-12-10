<script lang="ts">
  import type {
    NodeDefinition,
    NodeInstance,
  } from "@connection-environments/core";
  import { attempt } from "@connection-environments/shared/error";
  import { Application } from "pixi.js";
  import { onMount } from "svelte";
  import { renderNode } from "./render-node.js";
  import { errorMessages } from "#src/messages/index";
  import { Alert } from "#src/ui/index";

  let canvasHost: HTMLDivElement;
  let initializationError = $state<string | null>(null);

  onMount(() => {
    const application = new Application();
    let disposed = false;
    let initialized = false;

    async function initializeCanvas() {
      const initAttemptResult = await attempt(async () => {
        await application.init({
          resizeTo: window,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: window.devicePixelRatio || 1,
        });
      });
      if (!initAttemptResult.success) {
        if (!disposed) {
          initializationError = errorMessages.canvas.initializationFailure;
        }

        return;
      }
      initialized = true;
      if (disposed) {
        application.destroy({ removeView: true }, { children: true });

        return;
      }
      const definition: NodeDefinition = {
        id: "host-preview:node",
        extensionId: "host-preview",
        label: "Preview node",
        visual: {
          elements: [
            {
              kind: "graphics",
              commands: [
                { kind: "rect", x: 0, y: 0, width: 180, height: 80 },
                { kind: "fill", color: 0x293345, alpha: 1 },
                { kind: "stroke", color: 0x91b9ff, alpha: 1, width: 2 },
              ],
            },
            {
              kind: "text",
              text: "Preview node",
              x: 16,
              y: 26,
              style: {
                fontFamily: "sans-serif",
                fontSize: 20,
                fill: 0xf3f4f6,
              },
            },
          ],
        },
      };
      const instance: NodeInstance = {
        id: "preview-node-1",
        definitionId: definition.id,
        position: { x: 80, y: 80 },
      };
      const nodeRenderAttemptResult = renderNode({ definition, instance });
      if (!nodeRenderAttemptResult.success) {
        initializationError = nodeRenderAttemptResult.error.message;

        return;
      }
      application.stage.addChild(nodeRenderAttemptResult.value);
      canvasHost.appendChild(application.canvas);
    }
    void initializeCanvas();

    return () => {
      disposed = true;
      if (initialized) {
        application.destroy({ removeView: true }, { children: true });
      }
    };
  });
</script>

<div class="h-full w-full" bind:this={canvasHost}></div>
{#if initializationError}
  <div class="pointer-events-none fixed bottom-lg left-lg">
    <Alert>{initializationError}</Alert>
  </div>
{/if}
