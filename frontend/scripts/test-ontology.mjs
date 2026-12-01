import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { build, loadConfigFromFile } from "vite";

test(
  "global Ontology renders without a source registry and loads relations",
  { timeout: 60000 },
  async () => {
    const directory = await mkdtemp(
      new URL("../.ontology-test-", import.meta.url)
    );
    try {
      await mkdir(join(directory, "_relations/creates"), { recursive: true });
      await writeFile(
        join(directory, "_relations/creates/relation.json"),
        JSON.stringify({ title: "Creates" })
      );
      await mkdir(join(directory, "target"));
      await writeFile(join(directory, "target/index.mdx"), "# Target\n");
      await mkdir(join(directory, "asset"));
      await writeFile(
        join(directory, "asset/index.mdx"),
        "---\ntitle: Asset\nrelations:\n  - relationSlug: creates\n    subjectEnd: none\n    relatedEnd: arrow\n    relatedDoc: target\n---\n# Asset\n"
      );
      await writeFile(
        join(directory, "index.mdx"),
        '# Graph\n\n<Ontology subjectFilter={{ slugs: ["missing"] }} />\n'
      );
      await writeFile(
        join(directory, "entry.ts"),
        `export { default } from "./index.mdx"; export { getDocuments, getRelationDefinitions } from "@the-docs/core";`
      );
      const configPath = join(directory, "vite.config.ts");
      await writeFile(
        configPath,
        `import { createDocsConfig, flattenPlugins } from "../docs-vite-config.ts"; import docsConfig from "../docs.config.ts"; const config = createDocsConfig({ ...docsConfig, contentRoot: ${JSON.stringify(
          directory
        )} }); export default { resolve: config.resolve, plugins: flattenPlugins(config.plugins).filter((plugin) => ["the-docs-content", "@mdx-js/rollup", "docs-source-components"].includes(plugin.name)) };`
      );
      const { config } = await loadConfigFromFile(
        { command: "build", mode: "production" },
        configPath
      );
      const result = await build({
        configFile: false,
        logLevel: "silent",
        resolve: config.resolve,
        plugins: config.plugins,
        build: {
          ssr: join(directory, "entry.ts"),
          write: false,
          minify: false,
        },
      });
      const output = join(directory, "compiled.mjs");
      await writeFile(output, result.output[0].code);
      const {
        default: Document,
        getDocuments,
        getRelationDefinitions,
      } = await import(pathToFileURL(output).href);
      const html = renderToStaticMarkup(
        createElement(MemoryRouter, null, createElement(Document))
      );
      assert.match(html, /No documents match this ontology filter/);
      assert.equal(
        getDocuments().find((doc) => doc.slug === "asset").frontmatter
          .relations[0].relatedDoc,
        "target"
      );
      assert.ok(
        getRelationDefinitions().some(
          (relation) =>
            relation.slug === "creates" && relation.title === "Creates"
        )
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
);
