/**
 * Scopes the built stylesheet to the plug's root class.
 *
 * The remote's CSS is injected into the CARE page, which is itself a Tailwind
 * app with the same utility class names. Two utility sheets in one document
 * cannot coexist unscoped: whichever loads later wins for every shared class,
 * so a plain `.hidden` from this sheet would beat the host's `md:flex` and
 * collapse the host's responsive layout. Nesting every selector under the
 * root class keeps these rules inside the plug, and gives them the specificity
 * to beat the host's same-named utilities there, whatever the load order.
 *
 * Runs on the emitted CSS asset: `css.postcss` runs before Tailwind and cannot
 * see the generated utilities. Adapted from care_vision_prescription_fe.
 */
import type { AtRule, Plugin as PostcssPlugin, Root, Rule } from "postcss";
import selectorParser from "postcss-selector-parser";
import type { Plugin } from "vite";

const ROOT_LIKE = /^(?::root|:host(?:\([^)]*\))?|html|body)$/;
const THEME_STATE =
  /^(?:\.dark|\.high-contrast|\[data-theme=[^\]]*\]|:not\([^)]*\))+$/;
const OPAQUE_AT_RULES = new Set([
  "keyframes",
  "-webkit-keyframes",
  "property",
  "font-face",
  "counter-style",
  "font-feature-values",
  "font-palette-values",
]);

function scopeSelector(container: string, selector: string): string {
  const parts: string[] = [];
  selectorParser((root) => {
    root.each((part) => {
      const trimmed = part.toString().trim();
      if (ROOT_LIKE.test(trimmed)) {
        parts.push(container);
        return;
      }
      const theme = trimmed.replace(/^(?::root|:host|html|body)(?=[.[:])/, "");
      if (THEME_STATE.test(theme)) {
        parts.push(`${theme} ${container}`, `${container}${theme}`);
        return;
      }
      if (
        part.nodes.some(
          (node) => node.type === "class" && `.${node.value}` === container,
        )
      ) {
        parts.push(trimmed);
        return;
      }
      const compound = trimmed.match(
        /^(?::root|:host(?:\([^)]*\))?|html|body)([.#[:].*)$/,
      );
      parts.push(
        compound ? `${container}${compound[1]}` : `${container} ${trimmed}`,
      );
      // The plug's root element carries utility classes too.
      const relation = part.nodes.find((node) => node.type === "combinator");
      if (
        !compound &&
        part.first?.type === "class" &&
        (!relation || ["", ">"].includes(relation.value.trim()))
      ) {
        const self = part.clone();
        self.prepend(selectorParser.className({ value: container.slice(1) }));
        parts.push(self.toString().trim());
      }
    });
  }).processSync(selector);
  return [...new Set(parts)].join(", ");
}

function hasScopedParent(rule: Rule): boolean {
  let parent: Rule["parent"] | Root["parent"] = rule.parent;
  while (parent) {
    if (parent.type === "rule") return true;
    if (
      parent.type === "atrule" &&
      OPAQUE_AT_RULES.has((parent as AtRule).name.toLowerCase())
    ) {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

export function scopePlugin(container: string): PostcssPlugin {
  return {
    postcssPlugin: "care-plug-scope",
    Once(root) {
      root.walkRules((rule) => {
        // Nested selectors inherit the scope from their parent rule.
        if (!hasScopedParent(rule)) {
          rule.selector = scopeSelector(container, rule.selector);
        }
      });
    },
  };
}

/** Vite plugin: scope every emitted CSS asset under `container`. */
export function scopeTailwindOutput(container: string): Plugin {
  return {
    name: "care-plug-scope-css",
    enforce: "post",
    async generateBundle(_options, bundle) {
      const postcss = (await import("postcss")).default;
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (asset.type !== "asset" || !fileName.endsWith(".css")) continue;
        const result = await postcss([scopePlugin(container)]).process(
          String(asset.source),
          { from: fileName },
        );
        asset.source = result.css;
      }
    },
  };
}
