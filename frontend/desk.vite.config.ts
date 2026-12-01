import { fileURLToPath } from "node:url";
import { createDocsConfig, flattenPlugins } from "./docs-vite-config.ts";
import { defineConfig, type Plugin } from "vite";

const preset = createDocsConfig();
const bridge = fileURLToPath(
  new URL("./app/desk-boundary.tsx", import.meta.url),
);

// Keep preset dialogs and heading lookups inside the mounted documentation root.
const boundary: Plugin = {
  name: "desk-docs-boundary",
  enforce: "pre",
  transform(code, id) {
    if (id.endsWith("/packages/ui/src/components/hover-card.tsx")) {
      return `import { DeskPortal } from ${JSON.stringify(bridge)};\n${code}`
        .replace("<HoverCardPrimitive.Portal>", "<DeskPortal component={HoverCardPrimitive.Portal}>")
        .replace("</HoverCardPrimitive.Portal>", "</DeskPortal>");
    }
    if (!id.includes("/@the-docs/core/dist/components/")) return;
    const portals = [...code.matchAll(/_jsx[s]?\((\w+)\.Portal, \{/g)];
    if (portals.length) {
      code = `import { DeskPortal } from ${JSON.stringify(bridge)};\n${code}`;
      code = code.replace(
        /_jsx[s]?\((\w+)\.Portal, \{/g,
        (_match, component) =>
          `_jsx(DeskPortal, { component: ${component}.Portal,`,
      );
    }
    if (id.endsWith("/table-of-contents.js")) {
      if (!code.includes("function useActiveHeading(items) {") || !code.includes("document.getElementById(")) {
        throw new Error("The Docs heading adapter needs an update for this preset version");
      }
      code = `import { useDeskRoot } from ${JSON.stringify(bridge)};\n${code}`;
      code = code.replace(
        "function useActiveHeading(items) {",
        "function useActiveHeading(items) {\nconst deskRoot = useDeskRoot();",
      );
      code = code.replaceAll(
        "document.getElementById(",
        "deskRoot.getElementById(",
      );
    }
    return code;
  },
};

export default defineConfig({
  resolve: {
    ...preset.resolve,
    // Use the pinned upstream runtime until its portal API is published on npm.
    alias: [
      {
        find: /.*\/@the-docs\/plugin-excalidraw\/dist\/runtime\/excalidraw-image\.js$/,
        replacement: fileURLToPath(new URL("./vendor/the-docs/packages/plugin-excalidraw/src/runtime/excalidraw-image.tsx", import.meta.url)),
      },
      ...(Array.isArray(preset.resolve?.alias) ? preset.resolve.alias : []),
    ],
    dedupe: ["react", "react-dom"],
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  plugins: [
    ...flattenPlugins(preset.plugins ?? []).filter(
      (plugin) =>
        plugin.name.startsWith("@tailwindcss/") ||
        ["the-docs-content", "@mdx-js/rollup", "docs-source-components"].includes(plugin.name),
    ),
    boundary,
  ],
  css: {
    postcss: {
      plugins: [
        {
          postcssPlugin: "desk-shadow-selectors",
          OnceExit(root) {
            const defaults: string[] = [];
            root.walkAtRules("property", (property) => {
              property.walkDecls("initial-value", (declaration) => {
                defaults.push(`${property.params}:${declaration.value}`);
              });
            });
            // Shadow stylesheets do not register @property defaults in Chromium.
            root.append(`@layer properties { :host, *, ::before, ::after { ${defaults.join(";")} } }`);
          },
          Rule(rule) {
            rule.selector = rule.selector
              .replace(/:root|\bhtml\b/g, ":host")
              .replace(/\bbody\b/g, ".desk-docs-body");
          },
        },
      ],
    },
  },
  base: `${process.env.THE_DOCS_SOURCE_BASE || "/docs-assets/bmu-core"}/assets/desk/`,
  build: {
    outDir: ".desk-build",
    lib: {
      entry: "app/desk.tsx",
      formats: ["es"],
      fileName: () => "desk.js",
      cssFileName: "desk",
    },
    rollupOptions: { output: { assetFileNames: "[name][extname]" } },
  },
});
