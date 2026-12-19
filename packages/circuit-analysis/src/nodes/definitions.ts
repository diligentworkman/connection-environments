import type { RegisterNodeParameters } from "@connection-environments/api";
import { circuitNodeIds, nodePalette } from "./constants.js";

export const circuitNodeDefinitions: readonly RegisterNodeParameters[] = [
  {
    id: circuitNodeIds.resistor,
    label: "Resistor",
    visual: {
      elements: [
        {
          kind: "graphics",
          commands: [
            { kind: "rect", x: 0, y: 0, width: 160, height: 64 },
            { kind: "fill", color: nodePalette.bodyFill, alpha: 1 },
            { kind: "stroke", color: nodePalette.bodyStroke, alpha: 1, width: 2 },
            { kind: "moveTo", x: 16, y: 32 },
            { kind: "lineTo", x: 32, y: 32 },
            { kind: "lineTo", x: 38, y: 22 },
            { kind: "lineTo", x: 46, y: 42 },
            { kind: "lineTo", x: 54, y: 22 },
            { kind: "lineTo", x: 62, y: 42 },
            { kind: "lineTo", x: 68, y: 32 },
            { kind: "lineTo", x: 84, y: 32 },
            { kind: "stroke", color: nodePalette.accentStroke, alpha: 1, width: 2 },
          ],
        },
        {
          kind: "text",
          text: "R 1kΩ",
          x: 94,
          y: 23,
          style: {
            fontFamily: "sans-serif",
            fontSize: 16,
            fill: nodePalette.textFill,
          },
        },
      ],
    },
  },
  {
    id: circuitNodeIds.voltageSource,
    label: "Voltage Source",
    visual: {
      elements: [
        {
          kind: "graphics",
          commands: [
            { kind: "rect", x: 0, y: 0, width: 160, height: 64 },
            { kind: "fill", color: nodePalette.bodyFill, alpha: 1 },
            { kind: "stroke", color: nodePalette.bodyStroke, alpha: 1, width: 2 },
            { kind: "circle", x: 38, y: 32, radius: 16 },
            { kind: "stroke", color: nodePalette.accentStroke, alpha: 1, width: 2 },
          ],
        },
        {
          kind: "text",
          text: "V 5V DC",
          x: 68,
          y: 23,
          style: {
            fontFamily: "sans-serif",
            fontSize: 16,
            fill: nodePalette.textFill,
          },
        },
      ],
    },
  },
];
