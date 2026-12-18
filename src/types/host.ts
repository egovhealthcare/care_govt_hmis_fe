/**
 * The parts of CARE's plugin contract this plug uses. Inlined because the
 * plug cannot import from care_fe. Keep in sync with care_fe
 * `src/pluginTypes.ts` (`PluginManifest`, `PluginOverride`) and
 * `src/lib/override/types.ts` (`OverrideContextType`, `OverrideCondition`).
 */
import type { ComponentType, LazyExoticComponent, ReactNode } from "react";

/**
 * What an override condition sees. `route` is the current path name and
 * `page` its first segment (e.g. `"facility"`); CARE updates both on every
 * navigation.
 */
export interface OverrideContext {
  page?: string;
  route?: string;
  userRole?: string;
  facilityType?: string;
  custom?: Record<string, unknown>;
}

/** When an override applies. All the given fields must match. */
export interface OverrideCondition {
  page?: string | string[];
  userRole?: string | string[];
  facilityType?: string | string[];
  /** Ancestor components registered in CARE, outermost first. */
  stackPath?: string[];
  /** Any predicate on the context, such as a match on `route`. */
  custom?: (context: OverrideContext) => boolean;
}

/**
 * Replaces a CARE component registered under `component`. CARE registers a
 * component for override only when `REACT_MFE_REGISTERED_COMPONENTS` names
 * it (some, such as `PaymentReconciliationSheet`, register themselves).
 */
export interface PluginOverride {
  component: string;
  replacement: ComponentType<any> | LazyExoticComponent<ComponentType<any>>;
  condition?: OverrideCondition;
  /** Higher wins; default 0. */
  priority?: number;
  description?: string;
}

export interface PluginManifest {
  plugin: string;
  /** Path pattern (`/a/:id`) → page. Params arrive as strings. */
  routes?: Record<string, (params: Record<string, string>) => ReactNode>;
  components?: Record<string, LazyExoticComponent<ComponentType<any>>>;
  overrides?: readonly PluginOverride[];
}
