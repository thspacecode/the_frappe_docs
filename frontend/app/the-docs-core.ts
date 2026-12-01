// Bridge the pinned Ontology API until it is published on npm.
export * from "../node_modules/@the-docs/core/dist/index.js";
export { getDocuments, getRelationDefinitions } from "../vendor/the-docs/packages/core/src/content/registry.ts";
