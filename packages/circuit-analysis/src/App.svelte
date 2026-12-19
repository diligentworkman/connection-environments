<script lang="ts">
  import {
    connectHost,
    type HostConnection,
    type ThemeMode,
  } from "@connection-environments/api";
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { onMount } from "svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { circuitNodeDefinitions } from "./nodes/index.js";

  type BridgeStatus = "connecting" | "ready" | "error";

  let status = $state<BridgeStatus>("connecting");
  let errorMessage = $state<string | null>(null);
  let placedCount = $state(0);
  let connection = $state<HostConnection | null>(null);

  function applyTheme(theme: ThemeMode): void {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }

  onMount(() => {
    let disposed = false;
    let activeConnection: HostConnection | null = null;
    let unsubscribeTheme: (() => void) | null = null;

    async function initialize() {
      const connectResult = await connectHost();
      if (disposed) {
        if (connectResult.success) {
          connectResult.value.disconnect();
        }

        return;
      }
      if (!connectResult.success) {
        status = "error";
        errorMessage = connectResult.error.message;

        return;
      }
      activeConnection = connectResult.value;
      applyTheme(activeConnection.theme.get());
      unsubscribeTheme = activeConnection.theme.onChange(applyTheme);
      for (const definition of circuitNodeDefinitions) {
        const registerResult =
          await activeConnection.graph.registerNode(definition);
        if (disposed) {
          return;
        }
        if (!registerResult.success) {
          status = "error";
          errorMessage = registerResult.error.message;

          return;
        }
      }
      connection = activeConnection;
      status = "ready";
    }

    void initialize();

    return () => {
      disposed = true;
      unsubscribeTheme?.();
      activeConnection?.disconnect();
      connection = null;
    };
  });

  async function handleAddNode(definitionId: string) {
    if (!connection) {
      return;
    }
    errorMessage = null;
    const createResult = await connection.graph.createNode({ definitionId });
    if (!createResult.success) {
      errorMessage = createResult.error.message;

      return;
    }
    placedCount += 1;
  }
</script>

<main class="flex min-h-screen flex-col gap-3 p-3 text-xs">
  <header class="flex items-center justify-between border-b pb-2">
    <h1 class="font-semibold">Circuit Analysis</h1>
    <span class="text-muted-foreground">
      {#if status === "connecting"}
        Connecting...
      {:else if status === "ready"}
        Connected ({placedCount} placed)
      {:else}
        Disconnected
      {/if}
    </span>
  </header>

  <section class="flex flex-col gap-1.5">
    <p class="font-medium text-muted-foreground">Components</p>
    <div class="flex flex-wrap gap-1.5">
      {#each circuitNodeDefinitions as definition (definition.id)}
        <Button
          variant="outline"
          disabled={status !== "ready"}
          onclick={() => handleAddNode(definition.id)}
        >
          <PlusIcon />
          Add {definition.label}
        </Button>
      {/each}
    </div>
  </section>

  {#if errorMessage}
    <p class="border border-destructive/40 bg-destructive/10 p-2 text-destructive">
      {errorMessage}
    </p>
  {/if}
</main>
