import type { Resource } from '../types/artUIBase';

export type FontColorValue = string | Resource | number;

/**
 * Empty / missing color is treated as unset so the system theme token can apply.
 * Any caller-provided value (including #000000) is kept as-is.
 */
export function hasExplicitFontColor(color?: FontColorValue | null): boolean {
  return color !== undefined && color !== null && color !== '';
}

/**
 * Prefer the color the caller set; otherwise use the system/theme font color.
 */
export function resolveBaseFontColor<T extends FontColorValue>(
  explicitColor: T | undefined | null,
  systemFontColor: T
): T {
  if (hasExplicitFontColor(explicitColor)) {
    return explicitColor as T;
  }
  return systemFontColor;
}
