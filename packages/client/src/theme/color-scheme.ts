import { createColorScheme } from "@ui-sdk/core";
import type { ColorSchemeState, ColorSchemeValue } from "@ui-sdk/core";

export const colorScheme = createColorScheme({
  defaultValue: "system",
  global: true,
});

export function syncColorSchemeAttribute(state: ColorSchemeState) {
  if (state.value === "system") {
    delete document.documentElement.dataset.colorScheme;

    return;
  }
  document.documentElement.dataset.colorScheme = state.value;
}

export function cycleColorSchemeValue(
  current: ColorSchemeValue,
): ColorSchemeValue {
  switch (current) {
    case "system":
      return "light";
    case "light":
      return "dark";
    case "dark":
      return "system";
  }
}
