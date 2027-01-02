import { readdirSync } from "node:fs"
import path from "node:path"
import type { NextConfig } from "next"

// Första sökvägsdelen för varje sida i en mapp under app/, räknad när servern
// byggs (i dev: när den startar). proxy.ts skickar bara en utloggad besökare
// till login när sökvägen finns; en påhittad adress får appens 404 i stället.
// Routegrupper som (selected-project) räknas om till sina barn, _mappar är
// privata och [...not-found] är appens egen 404. Annan [param] på första nivån
// gör att alla sökvägar räknas som sidor ("*").
function routeSegments(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_") && entry.name !== "[...not-found]")
    .flatMap((entry) => {
      if (entry.name.startsWith("(")) return routeSegments(path.join(dir, entry.name))
      return entry.name.startsWith("[") ? ["*"] : [entry.name]
    })
}

const appDir = path.join(process.cwd(), "app")
const ROUTE_SEGMENTS = Object.fromEntries(
  ["", "verso", "flux", "tempus", "opus", "apsis", "caelus", "sigishund"].map((tenant) => [
    tenant,
    routeSegments(path.join(appDir, tenant)),
  ]),
)

const nextConfig: NextConfig = {
  env: {
    ROUTE_SEGMENTS: JSON.stringify(ROUTE_SEGMENTS),
  },
  // Deploys run .next/standalone so the image doesn't carry the full node_modules.
  output: "standalone",
  outputFileTracingIncludes: {
    // Read with fs at runtime, which file tracing can't see.
    "/favicon.ico": ["./app/icon.png"],
  },
  // *.localhost: the in-app browser pane treats loopback hosts as the project's own dev
  // server, while *.origo.test (a private-network host) gets a permission prompt per action.
  allowedDevOrigins: ["verso.origo.test","flux.origo.test","tempus.origo.test","apsis.origo.test","origo.test", "opus.origo.test", "caelus.origo.test", "sigishund.origo.test","*.localhost"],
  experimental: {
    // Turbopack's persistent FS cache does not prune (Next upstream). It grew to
    // ~2.4GB of .sst here and reloaded into the Node process until .next was wiped.
    // Off = no unbounded disk cache; cold compile is slower, sessions stay usable.
    turbopackFileSystemCacheForDev: false,
    // Tempus sends imported species lists of up to 5000 species through server actions.
    serverActions: { bodySizeLimit: "2mb" },
  },
  images: {
    // /api/files always carries a dynamic ?url= value, so search can't be
    // pinned to an exact string here — the route itself validates the url.
    localPatterns: [{ pathname: "/api/files" }],
  },
  async headers() {
    return [
      {
        // The push service worker must never be cached — clients need to pick
        // up new logic immediately.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ]
  },
}

export default nextConfig
