import { fileURLToPath } from "node:url";
import { createDocsVitePlugins } from "./vendor/the-docs/packages/core/src/build/index.ts";
import { createViteConfig } from "@the-docs/preset-default/vite";
import { bpmnRehypePlugin } from "@the-docs/plugin-bpmn/build";
import { dataTableRehypePlugin } from "@the-docs/plugin-data-table/build";
import { excalidrawRehypePlugin } from "@the-docs/plugin-excalidraw/build";
import { mermaidRehypePlugin } from "@the-docs/plugin-mermaid/build";
import { ontologyRehypePlugin } from "./vendor/the-docs/packages/plugin-ontology/src/build/index.ts";
import { syntaxHighlighterRehypePlugin } from "@the-docs/plugin-syntax-highlighter/build";
import type { Plugin, PluginOption } from "vite";
import docsConfig from "./docs.config.ts";
import { sourceComponentsPlugin } from "./source-components.ts";

export function flattenPlugins(plugins: PluginOption[]): Plugin[] {
  return plugins.flatMap((plugin): Plugin[] =>
    Array.isArray(plugin)
      ? flattenPlugins(plugin)
      : plugin && typeof plugin === "object" && "name" in plugin
        ? [plugin]
        : [],
  );
}

export function createDocsConfig(config = docsConfig) {
  const preset = createViteConfig(config);
  const options = config.plugins;
  const contentPlugins = createDocsVitePlugins({
    contentRoot: config.contentRoot,
    mdx: {
      providerImportSource: fileURLToPath(new URL("./app/mdx-components.ts", import.meta.url)),
      rehypePlugins: [
        ...(options.mermaid === false ? [] : [mermaidRehypePlugin(options.mermaid)]),
        ...(options.syntaxHighlighter === false ? [] : [syntaxHighlighterRehypePlugin(options.syntaxHighlighter)]),
        ...(options.excalidraw === false ? [] : [excalidrawRehypePlugin(options.excalidraw)]),
        ...(options.bpmn === false ? [] : [bpmnRehypePlugin(options.bpmn)]),
        ...(options.dataTable === false ? [] : [dataTableRehypePlugin(options.dataTable)]),
        ontologyRehypePlugin,
      ],
    },
  });
  return {
    ...preset,
    resolve: {
      ...preset.resolve,
      alias: [
        {
          find: /^@the-docs\/core$/,
          replacement: fileURLToPath(new URL("./app/the-docs-core.ts", import.meta.url)),
        },
        {
          find: "@the-docs/ui/components/hover-card",
          replacement: fileURLToPath(new URL("./vendor/the-docs/packages/ui/src/components/hover-card.tsx", import.meta.url)),
        },
      ],
    },
    plugins: [
      ...contentPlugins,
      ...flattenPlugins(preset.plugins ?? []).filter(
        (plugin) => !["the-docs-content", "@mdx-js/rollup"].includes(plugin.name),
      ),
      sourceComponentsPlugin(config.contentRoot),
    ],
  };
}
