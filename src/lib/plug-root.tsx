import type { ReactNode } from "react";

/**
 * The plugin slug. It is the federation name, the manifest `plugin`, and
 * `care.json` `id` and `frontend.name`. CARE loads `public/locale/<lng>.json`
 * into the i18n namespace of this name.
 */
export const PLUGIN_SLUG = "care_govt_hmis_fe";

/**
 * The class on each plug root. The production stylesheet is scoped to it
 * (`scripts/postcss-scope-plugin.ts`), so the plug's utilities apply only
 * below an element that carries it, and never restyle CARE.
 *
 * Plug pages render in `PlugRoot`. Component overrides put the class on
 * their own root element. Portalled popups get it on Base UI's portal element
 * (see the "plugin adaptation" notes in `src/components/ui/`), which Base UI
 * still appends to the end of <body> for each popup, so plug popups stack
 * above an open CARE sheet as they did before.
 */
export const PLUG_ROOT_CLASS = "care-govt-hmis-fe";

/** Scopes the plug's stylesheet to a plug page without adding a box. */
export function PlugRoot({ children }: { children: ReactNode }) {
  return (
    <div className={PLUG_ROOT_CLASS} style={{ display: "contents" }}>
      {children}
    </div>
  );
}
