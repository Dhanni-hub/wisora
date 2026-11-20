// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";

// Only public connection settings belong in browser bundles. Resolve them at
// build time too, since hosted builds may supply only the server-side names.
const fileEnv = loadEnv("production", process.cwd(), "VITE_");
const cloudUrl = process.env['VITE_SUPABASE_URL'] || fileEnv['VITE_SUPABASE_URL'] || process.env['SUPABASE_URL'];
const cloudPublicKey = process.env['VITE_SUPABASE_PUBLISHABLE_KEY'] || fileEnv['VITE_SUPABASE_PUBLISHABLE_KEY'] || process.env['SUPABASE_PUBLISHABLE_KEY'];

export default defineConfig({
  vite: {
    define: {
      ...(cloudUrl ? { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(cloudUrl) } : {}),
      ...(cloudPublicKey ? { 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(cloudPublicKey) } : {}),
    },
    plugins: [{
      name: 'wisora-public-cloud-settings',
      apply: 'build',
      // The managed preview wrapper injects settings after importing this file.
      // Validate the final merged configuration, not the importing process.
      configResolved(config) {
        for (const key of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
          const value = config.define?.[`import.meta.env.${key}`] ?? config.env[key];
          if (!value || value === 'undefined' || value === '""') {
            // Warn only: the managed build wrapper may supply settings through
            // channels not visible here, so a hard failure blocks valid builds.
            config.logger.warn(`Wisora: public Cloud setting ${key} not visible in resolved config.`);
          }
        }
      },
    }],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
