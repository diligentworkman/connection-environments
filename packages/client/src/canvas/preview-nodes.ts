import type { NodeDefinition } from "@connection-environments/core/graph";
import type { GraphSession } from "@connection-environments/core/graph-session";

export function seedPreviewNodes(graphSession: GraphSession): void {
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
  graphSession.registerDefinition(definition);
  graphSession.apply({
    kind: "addNodes",
    nodes: [
      {
        id: "preview-node-1",
        definitionId: definition.id,
        position: { x: 80, y: 80 },
      },
      {
        id: "preview-node-2",
        definitionId: definition.id,
        position: { x: 340, y: 180 },
      },
    ],
  });
}
