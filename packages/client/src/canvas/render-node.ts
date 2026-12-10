import type { NodeVisual } from "@connection-environments/core";
import { attempt } from "@connection-environments/shared/error";
import type { AttemptResult } from "@connection-environments/shared/error";
import { Container, Graphics, Text } from "pixi.js";
import { errorMessages } from "#src/messages/index";
import type { RenderNodeParameters } from "./types.js";

function renderVisual(visual: NodeVisual): AttemptResult<Container> {
  const container = new Container();

  for (const element of visual.elements) {
    switch (element.kind) {
      case "graphics": {
        const graphics = new Graphics();
        container.addChild(graphics);
        for (const command of element.commands) {
          switch (command.kind) {
            case "moveTo":
              graphics.moveTo(command.x, command.y);
              break;
            case "lineTo":
              graphics.lineTo(command.x, command.y);
              break;
            case "closePath":
              graphics.closePath();
              break;
            case "rect":
              graphics.rect(
                command.x,
                command.y,
                command.width,
                command.height,
              );
              break;
            case "circle":
              graphics.circle(command.x, command.y, command.radius);
              break;
            case "fill":
              graphics.fill({ color: command.color, alpha: command.alpha });
              break;
            case "stroke":
              graphics.stroke({
                color: command.color,
                alpha: command.alpha,
                width: command.width,
              });
              break;
            default: {
              const unsupported: never = command;
              container.destroy({ children: true });

              return attempt.error({
                message:
                  errorMessages.canvas.unsupportedGraphicsCommand(unsupported),
                cause: unsupported,
              });
            }
          }
        }
        break;
      }
      case "text": {
        const text = new Text({ text: element.text, style: element.style });
        container.addChild(text);
        text.position.set(element.x, element.y);
        break;
      }
      case "group": {
        const groupRenderAttemptResult = renderVisual({
          elements: element.children,
        });
        if (!groupRenderAttemptResult.success) {
          container.destroy({ children: true });

          return groupRenderAttemptResult;
        }
        const group = groupRenderAttemptResult.value;
        container.addChild(group);
        group.position.set(element.x, element.y);
        group.rotation = element.rotation;
        break;
      }
      case "svg":
        container.destroy({ children: true });

        return attempt.error({
          message: errorMessages.canvas.svgAssetResolutionRequired,
          cause: element,
        });
      default: {
        const unsupported: never = element;
        container.destroy({ children: true });

        return attempt.error({
          message: errorMessages.canvas.unsupportedVisualElement(unsupported),
          cause: unsupported,
        });
      }
    }
  }

  return attempt.value(container);
}

export function renderNode({
  definition,
  instance,
}: RenderNodeParameters): AttemptResult<Container> {
  if (instance.definitionId !== definition.id) {
    return attempt.error({
      message: errorMessages.canvas.mismatchedNodeDefinition(instance.id),
      cause: undefined,
    });
  }
  const visualRenderAttemptResult = renderVisual(definition.visual);
  if (!visualRenderAttemptResult.success) {
    return visualRenderAttemptResult;
  }
  const container = visualRenderAttemptResult.value;
  container.label = instance.id;
  container.position.set(instance.position.x, instance.position.y);

  return attempt.value(container);
}
