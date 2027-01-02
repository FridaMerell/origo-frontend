import { useSyncExternalStore } from "react"
import { SITE_URL, siteAppUrl } from "@/app/lib/config"
import { APP_LINKS, appHref } from "@/app/lib/tenant-links"

/** Keyed by app id. */
type AppHrefs = Record<string, string>

// The public addresses, for the server and the first client render, so the links between the
// apps are in the HTML that search engines read.
const SITE_HREFS: AppHrefs = Object.fromEntries(
  APP_LINKS.map((app) => [app.id, app.id === "origo" ? `${SITE_URL}/` : siteAppUrl(app.id)]),
)
let hrefs: AppHrefs | null = null

// The links depend only on the page's host, which never changes while it is open.
const subscribe = () => () => {}

function getHrefs() {
  hrefs ??= Object.fromEntries(APP_LINKS.map((app) => [app.id, appHref(app.id)]))
  return hrefs
}

/**
 * Each app's address. The server and the first client render get the public addresses; after
 * that, the addresses on the current host (which only the browser knows).
 */
export function useAppHrefs() {
  return useSyncExternalStore(subscribe, getHrefs, () => SITE_HREFS)
}
