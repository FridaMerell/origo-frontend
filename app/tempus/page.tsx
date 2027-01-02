import type { Metadata } from "next"
import { cookies } from "next/headers"
import { JsonLd, pageMetadata, webApplication } from "@/app/components/ui/JsonLd"
import { TEMPUS_ALL_SWEDEN, TEMPUS_GEO_AREA_COOKIE } from "@/app/lib/config"
import { getCurrentUser } from "@/app/lib/dal/auth"
import { getTempusGeoAreas } from "@/app/lib/dal/tempus/geo"
import { getTempusAllObservationsPage, getTempusYearSummary } from "@/app/lib/dal/tempus/observations"
import { formatDateLong, isoDateKey, SWEDISH_TIME_ZONE } from "@/app/lib/formatters"
import HomeView from "./home-view"
import { areaPosition } from "./home/area-position"
import { getNextRouteOverview } from "./home/next-route"
import { ObservationsSection } from "./home/observations-section"
import { OverviewProvider } from "./home/overview-provider"
import { overviewResources } from "./home/resources"
import { RouteOverview, formatRouteDate } from "./home/route-overview"
import { readSeed } from "./home/seed"
import { parseSelection } from "./home/selection"
import { yearBannerYear } from "./home/year-banner"

const title = "Säsongsöversikt för arter och naturobservationer | Tempus"
const description =
  "Vad det är säsong för just nu bland arterna i Sverige, när de toppar och var de lever, med ruttplanering och egna observationer."

export const metadata: Metadata = {
  title,
  description,
  ...pageMetadata({ path: "/", app: "tempus", title, description }),
}

const OBSERVATIONS_PAGE_SIZE = 8

// ISO week: the week that holds the year's first Thursday is week 1.
function isoWeek(date: Date) {
  const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7))
  return Math.ceil(((thursday.getTime() - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)
}

export default async function TempusPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // Nothing that can start without the area list waits for it.
  const geoAreasRequest = getTempusGeoAreas()
  const routeRequest = getNextRouteOverview()
  const [params, user, cookieStore] = await Promise.all([searchParams, getCurrentUser(), cookies()])
  const isGuest = !user
  const today = new Date()
  // The year summary needs a session. Outside its weeks the banner can be
  // previewed with ?visa-arsbanner, in development only. Its months are only
  // fetched while it shows.
  const bannerPreview = process.env.NODE_ENV !== "production" && "visa-arsbanner" in params
  const yearBanner = isGuest
    ? null
    : yearBannerYear(today) ?? (bannerPreview ? Number(isoDateKey(today, SWEDISH_TIME_ZONE).slice(0, 4)) : null)
  const yearBannerRequest = yearBanner ? getTempusYearSummary(yearBanner) : null
  const observationPageParam = Number([params.obs].flat()[0])
  const observationPage = Number.isInteger(observationPageParam) && observationPageParam > 0 ? observationPageParam : 1
  const selection = parseSelection((name) => [params[name]].flat()[0], isGuest)
  const seedFor = (geoAreaId: string | null) => readSeed(selection, overviewResources(geoAreaId))

  // With an area already chosen (or "all of Sweden") the overview starts at once,
  // alongside the area list; only a first visit has to wait for the list's default.
  const storedId = cookieStore.get(TEMPUS_GEO_AREA_COOKIE)?.value
  const earlyAreaId = storedId && storedId !== TEMPUS_ALL_SWEDEN ? storedId : null
  const earlySeed = storedId ? seedFor(earlyAreaId) : null
  const geoAreas = await geoAreasRequest
  const geoArea = storedId === TEMPUS_ALL_SWEDEN
    ? null
    : geoAreas.find((candidate) => candidate.id === storedId) ?? geoAreas[0] ?? null
  const geoAreaId = geoArea?.id ?? null
  // A stored area that no longer exists falls back to the default.
  const [seed, route, observations, yearSummary] = await Promise.all([
    earlySeed && geoAreaId === earlyAreaId ? earlySeed : seedFor(geoAreaId),
    routeRequest,
    // The endpoint needs a signed-in user.
    isGuest ? null : getTempusAllObservationsPage({ page: observationPage, page_size: OBSERVATIONS_PAGE_SIZE }),
    yearBannerRequest,
  ])
  const observationPageCount = Math.max(1, Math.ceil((observations?.count ?? 0) / OBSERVATIONS_PAGE_SIZE))
  // A page of observations keeps the rest of the page's choices in the address.
  const otherParams = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    if (name !== "obs" && typeof value === "string") otherParams.set(name, value)
  }

  return (
    <OverviewProvider geoAreaId={geoAreaId} isGuest={isGuest} seed={seed}>
      <JsonLd data={webApplication("tempus")} />
      <HomeView
        areaName={geoArea?.name ?? "Hela Sverige"}
        position={areaPosition(geoArea?.geometry ?? null)}
        todayLabel={formatDateLong(today)}
        week={isoWeek(today)}
        currentMonth={today.getMonth()}
        route={<RouteOverview routeOverview={route} />}
        observations={
          observations ? (
            <ObservationsSection
              observations={observations.results}
              page={observationPage}
              pageCount={observationPageCount}
              query={otherParams.toString()}
            />
          ) : null
        }
        observationCount={observations?.count ?? 0}
        yearBanner={yearBanner ? { year: yearBanner, months: yearSummary?.months ?? null } : null}
        nextRoute={route ? { name: route.route.name, date: formatRouteDate(route.route.planned_date) } : null}
      />
    </OverviewProvider>
  )
}
