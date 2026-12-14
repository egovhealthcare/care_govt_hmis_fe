// Stand-in for `i18next` in the plug's own source, resolved in vite.config.ts.
// `i18next` is not shared through federation, so its global `t` is a second,
// uninitialised instance that returns no text. This `t` uses the host's
// instance, which `react-i18next` (shared) holds.
import type { TFunction } from "i18next";
import { getI18n } from "react-i18next";

export const t = ((...args: Parameters<TFunction>) =>
  getI18n().t(...args)) as TFunction;
