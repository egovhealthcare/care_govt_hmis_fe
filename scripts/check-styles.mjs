// Checks the built stylesheet: every rule is scoped to the plug root, and the
// sheet declares no CareUI token, font face or reset of its own, so the plug
// inherits CARE's theme instead of replacing it. Run after `npm run build`.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const CONTAINER = `.${pkg.name.replaceAll("_", "-")}`;
const OPAQUE_AT_RULES = new Set(["keyframes", "-webkit-keyframes", "property"]);
// The tokens CARE declares on :root in src/style/careui.css (care_fe 70c10dd).
const HOST_TOKENS = new Set([
  "--font-figtree",
  "--font-geist-mono",
  "--font-size-scale",
  "--ease-out",
  "--ease-in-out",
  "--ease-drawer",
  "--primary-50",
  "--primary-100",
  "--primary-200",
  "--primary-300",
  "--primary-400",
  "--primary-500",
  "--primary-600",
  "--primary-700",
  "--primary-800",
  "--primary-900",
  "--primary-950",
  "--radius",
  "--background",
  "--soft-background",
  "--muted-background",
  "--strong-background",
  "--muted",
  "--foreground",
  "--muted-foreground",
  "--soft-foreground",
  "--disabled-foreground",
  "--placeholder-foreground",
  "--inverse-foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--primary",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--accent",
  "--accent-foreground",
  "--destructive",
  "--destructive-foreground",
  "--soft-border",
  "--border",
  "--strong-border",
  "--stronger-border",
  "--inverse-border",
  "--input",
  "--ring",
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
  "--sidebar",
  "--sidebar-foreground",
  "--sidebar-primary",
  "--sidebar-primary-foreground",
  "--sidebar-accent",
  "--sidebar-accent-foreground",
  "--sidebar-border",
  "--sidebar-ring",
]);

const assets = fileURLToPath(new URL("../dist/assets", import.meta.url));
const failures = [];
for (const file of readdirSync(assets).filter((f) => f.endsWith(".css"))) {
  const root = postcss.parse(readFileSync(join(assets, file), "utf8"));
  root.walkAtRules("font-face", () =>
    failures.push(`${file}: declares a @font-face`),
  );
  root.walkDecls((decl) => {
    if (HOST_TOKENS.has(decl.prop)) {
      failures.push(`${file}: redeclares the CareUI token ${decl.prop}`);
    }
  });
  root.walkRules((rule) => {
    for (let parent = rule.parent; parent; parent = parent.parent) {
      if (parent.type === "rule") return;
      if (parent.type === "atrule" && OPAQUE_AT_RULES.has(parent.name)) return;
    }
    selectorParser((selectors) => {
      selectors.each((selector) => {
        const scoped = selector.nodes.some(
          (node) => node.type === "class" && `.${node.value}` === CONTAINER,
        );
        if (!scoped) failures.push(`${file}: unscoped ${selector.toString()}`);
      });
    }).processSync(rule.selector);
  });
}

if (failures.length) {
  console.error(`FAIL: the stylesheet must stay inside ${CONTAINER}:`);
  for (const failure of [...new Set(failures)]) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`OK: every rule is scoped to ${CONTAINER} and uses CARE's tokens.`);
