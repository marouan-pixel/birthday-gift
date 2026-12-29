import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// OpenNext runs `buildCommand` instead of the default `npm run build`.
// `npm run build` now invokes `opennextjs-cloudflare build`, so the default
// would recurse infinitely. The OpenNext CLI sets NEXT_PRIVATE_STANDALONE
// (standalone output mode) in the environment before executing this command.
const config = {
  ...defineCloudflareConfig(),
  buildCommand: "next build",
};

export default config;
