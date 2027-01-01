export const API_BASE_URL = process.env.ORIGO_API_URL ?? "http://api.origo.test:8000";
// Public API origin for browser-to-API requests. This is intentionally limited
// to the base URL: authentication continues through the shared session cookie.
export const PUBLIC_API_BASE_URL = process.env.NEXT_PUBLIC_ORIGO_API_URL ?? "http://api.origo.test:8000";

// Browser-to-API URL. In dev (API on an explicit port) this uses the page's own
// hostname on the API port: cookies ignore ports, so the session cookie is sent
// even in browsers (Firefox, mobile) that withhold it from api.<host>.
// Server-side, or with a default port (production), the URL is returned as is.
export function browserApiUrl(path: string): URL {
  const url = new URL(path, PUBLIC_API_BASE_URL);
  if (typeof window === "undefined" || !url.port) return url;
  const pageHost = window.location.hostname;
  const parentHost = url.hostname.replace(/^api\./, "");
  if (url.hostname !== pageHost && pageHost.endsWith(parentHost)) url.hostname = pageHost;
  return url;
}
// Origos publika rotadress, utan avslutande snedstreck. Apparna ligger på
// underdomäner till den. Används för absoluta adresser i JSON-LD och metadata.
// NEXT_PUBLIC_ORIGO_SITE_URL vinner om den är satt. Annars byggs adressen av
// den publika API-adressen (api.<rot>) utan "api.", med samma protokoll. Bara
// när API:t har en uttrycklig port, som i utveckling, används frontendens
// utvecklingsadress.
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_ORIGO_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const api = new URL(PUBLIC_API_BASE_URL);
  if (api.port) return `http://${api.hostname.replace(/^api\./, "")}:3000`;
  return `${api.protocol}//${api.hostname.replace(/^api\./, "")}`;
}
export const SITE_URL = resolveSiteUrl();
// En apps publika adress: en underdomän till rotadressen, som appHref bygger dem.
export function siteAppUrl(id: string): string {
  const url = new URL(SITE_URL);
  url.hostname = `${id}.${url.hostname}`;
  return url.toString();
}
export const ORIGO_VERSION =process.env.NEXT_PUBLIC_ORIGO_VERSION ?? "0.0.1";

// Google Maps JavaScript API key. Inlined into the client bundle at build time,
// so restrict it by HTTP referrer in the Google Cloud console.
export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

export const AUTH_ENDPOINTS = {
  csrf: "/api/accounts/csrf/",
  login: "/api/accounts/login/",
  logout: "/api/accounts/logout/",
  user: "/api/accounts/self/",
  profile: (id: number | string) => `/api/accounts/self/${encodeURIComponent(id)}/`,
  setPassword: "/api/accounts/self/set-password/",
} as const;

export const ACCOUNTS_ENDPOINTS = {
  users: "/api/accounts/users/",
  selfToken: "/api/accounts/self/token/",
  activity: "/api/accounts/activity/",
  announcements: "/api/accounts/announcements/",
  announcementTest: "/api/accounts/announcements/test/",
  invitations: "/api/accounts/invitations/",
  invitation: (id: string) => `/api/accounts/invitations/${encodeURIComponent(id)}/`,
  redeemInvitation: "/api/accounts/invitations/redeem/",
  notifications: "/api/accounts/notifications/",
  notification: (id: string) => `/api/accounts/notifications/${encodeURIComponent(id)}/`,
  notificationsSummary: "/api/accounts/notifications/summary/",
  notificationRead: (id: string) => `/api/accounts/notifications/${encodeURIComponent(id)}/read/`,
  notificationsReadAll: "/api/accounts/notifications/read-all/",
  pushSubscriptions: "/api/accounts/push-subscriptions/",
  pushTest: "/api/accounts/push-subscriptions/test/",
} as const;

export const VERSO_ENDPOINTS = {
  facilities: "/api/verso/houses/",
  facility: (id: string) => `/api/verso/houses/${encodeURIComponent(id)}/`,
  dashboard: "/api/verso/houses/dashboard/",
  bookings: "/api/verso/bookings/",
  bookingRequests: "/api/verso/booking-requests/",
  checkOuts: "/api/verso/check-outs/",
  ventures: "/api/verso/ventures/",
  ventureTasks: "/api/verso/venture-tasks/",
  expenses: "/api/verso/expenses/",
  yearlyExpenses: "/api/verso/expenses/year_expenses/",
  versoUpdates: "/api/verso/updates/",
  drawings: "/api/verso/drawings/",
  drawingPages: "/api/verso/drawing-pages/",
  photos: "/api/verso/photos/",
  albums: "/api/verso/albums/",
  photoTags: "/api/verso/photo-tags/",
  people: "/api/verso/people/",
  personRelations: "/api/verso/person-relations/",
  documents: "/api/verso/documents/",
  onThisDay: "/api/verso/houses/on_this_day/",
  historyEvents: "/api/verso/history-events/",
  residentialHeating: "/api/verso/residential-heating/",
} as const;

// Appoberoende: historiska orter och kartblad (Riksarkivet) och kulturarv (K-samsök).
export const HISTORICAL_ENDPOINTS = {
  places: "/api/historical-maps/places/",
  place: (id: string) => `/api/historical-maps/places/${encodeURIComponent(id)}/`,
  sheet: (imageId: string) => `/api/historical-maps/sheets/${encodeURIComponent(imageId)}/`,
  orthophoto: (layer: string, z: string, x: string, y: string) =>
    `/api/historical-maps/orthophoto/${encodeURIComponent(layer)}/${z}/${x}/${y}.jpg`,
  orthophotoLayers: "/api/historical-maps/orthophoto/layers/",
  seriesTile: (series: string, z: string, x: string, y: string, year: string | null) =>
    `/api/historical-maps/series/${encodeURIComponent(series)}/${z}/${x}/${y}.webp${year ? `?year=${year}` : ""}`,
  seriesStatus: (series: string) => `/api/historical-maps/series/${encodeURIComponent(series)}/status/`,
  sites: "/api/heritage-sites/",
  photos: "/api/heritage-photos/",
  folklore: "/api/place-folklore/",
  manors: "/api/manors/",
  legends: "/api/legend-parishes/",
  runeImages: (id: string, page: string) => `/api/rune-images/${encodeURIComponent(id)}/?${new URLSearchParams({ page })}`,
  // Id:t är "lamning/<uuid>" eller "bbr/<siffror>"; snedstrecket är en del av sökvägen.
  site: (id: string) => `/api/heritage-sites/${id.split("/").map(encodeURIComponent).join("/")}/`,
} as const;

export const FLUX_ENDPOINTS = {
  projects: "/api/flux/projects/",
  projectDesign: (id: string) => `/api/flux/projects/${encodeURIComponent(id)}/design/`,
  timeline: "/api/flux/timeline/",
  projectBoard: (id: string) => `/api/flux/projects/${encodeURIComponent(id)}/board/`,
  milestones: "/api/flux/milestones/",
  tasks: "/api/flux/tasks/",
  updates: "/api/flux/updates/",
  documents: "/api/flux/documents/",
  entities: "/api/flux/entities/",
  fields: "/api/flux/fields/",
  relations: "/api/flux/relations/",
  stackProfiles: "/api/flux/stack-profiles/",
  resources: "/api/flux/resources/",
  apiProjections: "/api/flux/api-projections/",
  apiOperations: "/api/flux/api-operations/",
  apiOperationResponses: "/api/flux/api-operation-responses/",
  providers: "/api/flux/providers/",
  roles: "/api/flux/roles/",
  rolePermissions: "/api/flux/role-permissions/",
  screens: "/api/flux/screens/",
  integrations: "/api/flux/integrations/",
  integrationOperations: "/api/flux/integration-operations/",
  seedRows: "/api/flux/seed-rows/",
  identities: "/api/flux/identities/",
  projectScaffold: (id: number | string) => `/api/flux/projects/${encodeURIComponent(String(id))}/scaffold/`,
  projectScaffoldDocument: (id: number | string) => `/api/flux/projects/${encodeURIComponent(String(id))}/scaffold-document/`,
  projectGenerateTasks: (id: number | string) => `/api/flux/projects/${encodeURIComponent(String(id))}/generate-tasks/`,
} as const;

// BirdNET acoustic detections. The detection stream sits *outside* the
// /api/tempus/ prefix; device management stays under TEMPUS_ENDPOINTS.
export const BIRDNET_ENDPOINTS = {
  detectionStream: "/api/birdnet/detections/stream",
} as const;

// Browser-facing URL for the direct BirdNET SSE connection. The API and
// frontend share a parent domain, so EventSource sends the session cookie to
// the API without a Next.js proxy.
export const BIRDNET_STREAM_URL = new URL(
  BIRDNET_ENDPOINTS.detectionStream,
  PUBLIC_API_BASE_URL
).toString();

export const APSIS_ENDPOINTS = {
  posts: "/api/apsis/posts/",
  places: "/api/apsis/places/",
  placeSummaries: "/api/apsis/places/summaries/",
  place: (id: string) => `/api/apsis/places/${encodeURIComponent(id)}/`,
} as const;

export const TEMPUS_ENDPOINTS = {
  countryOverview: "/api/tempus/country-overview/",
  landCover: "/api/tempus/land-cover/",
  administrativeBoundaries: "/api/tempus/administrative-boundaries/",
  birdnetDevices: "/api/tempus/birdnet-devices/",
  checklists: "/api/tempus/checklists/",
  checklistRegister: (id: string) => `/api/tempus/checklists/${id}/register/`,
  checklistSyncCategory: (id: string) => `/api/tempus/checklists/${id}/sync-category/`,
  checklistItems: "/api/tempus/checklist-items/",
  observations: "/api/tempus/observations/",
  allObservations: "/api/tempus/all-observations/",
  recordings: "/api/tempus/recordings/",
  observationsByCategory: "/api/tempus/observations/by-category/",
  allObservationsByCategory: "/api/tempus/all-observations/by-category/",
  observationsSyncChecklists: "/api/tempus/observations/sync-checklists/",
  observationsYearSummary: "/api/tempus/observations/year-summary/",
  observationsProfile: "/api/tempus/observations/profile/",
  interestingSpots: "/api/tempus/interesting-spots/",
  geoAreas: "/api/tempus/geo-areas/",
  locales:"/api/tempus/locales/",
  localeLandCover: (id: number | string) => `/api/tempus/locales/${encodeURIComponent(id)}/land-cover/`,
  localeLandCoverMap: (id: number | string) => `/api/tempus/locales/${encodeURIComponent(id)}/land-cover/map/`,
  localeAdministrativeBoundaries: (id: number | string) => `/api/tempus/locales/${encodeURIComponent(id)}/administrative-boundaries/`,
  speciesFollow: "/api/tempus/species-follows/",
  speciesFollowsMine: "/api/tempus/species-follows/my_follows/",
  speciesFollowItem: (id: string) => `/api/tempus/species-follows/${encodeURIComponent(id)}/`,
  speciesUnfollow: (taxonId: string) =>
    `/api/tempus/species-follows/unfollow/?species=${encodeURIComponent(taxonId)}`,
  species: "/api/tempus/species/",
  speciesResolve: "/api/tempus/species/resolve/",
  speciesSeasonLookup: "/api/tempus/species/season-lookup/",
  speciesSeasonalOverview: "/api/tempus/species/seasonal-overview/",
  speciesSeasonalLandscapes: "/api/tempus/species/seasonal-landscapes/",
  speciesImportChecklist: "/api/tempus/species/import-checklist/",
  speciesRegister: "/api/tempus/species/register/",
  speciesRegisterBatch: "/api/tempus/species/register-batch/",
  speciesGeneratePhenograms: "/api/tempus/species/generate-phenograms/",
  speciesSearch: "/api/tempus/species/search/",
  speciesCategories: "/api/tempus/species-categories/",
  speciesPhenogram: (id: string) => `/api/tempus/species/${id}/phenogram/`,
  routes: "/api/tempus/routes/",
  routeStops: "/api/tempus/route-stops/",
  routeSuggestedStops: (id: string) => `/api/tempus/routes/${id}/suggested-stops/`,
} as const;


export const OPUS_ENDPOINTS = {
  alignmentSets: "/api/opus/alignment-sets/",
  alignments: "/api/opus/alignments/",
  annotations: "/api/opus/annotations/",
  bookmarks: "/api/opus/bookmarks/",
  excerpts: "/api/opus/excerpts/",
  lexicalEntries: "/api/opus/lexical-entries/",
	read: (workId: number | string) => `/api/opus/read/${encodeURIComponent(String(workId))}/`,
	readProgress: (workId: number | string) => `/api/opus/read/${encodeURIComponent(String(workId))}/progress/`,
  sourceFiles: "/api/opus/source-files/",
  textUnits: "/api/opus/text-units/",
	editions: "/api/opus/editions/",
	authors: "/api/opus/authors/",
	authorAliases: "/api/opus/author-aliases/",
	authorIdentifiers: "/api/opus/author-identifiers/",
	bibliographyEntries: "/api/opus/bibliography-entries/",
	workContributors: "/api/opus/work-contributors/",
  users: "/api/opus/users/",
  works: "/api/opus/works/",
} as const;

export const SESSION_COOKIE = "origo_sessionid";
export const CSRF_COOKIE = "origo_csrftoken";
export const FACILITY_COOKIE = "verso_facility";
export const VERSO_MODE_COOKIE = "verso_mode";
export const FLUX_PROJECT_COOKIE = "flux_project";
export const TEMPUS_GEO_AREA_COOKIE = "tempus_geo_area";
export const TEMPUS_ALL_SWEDEN = "__all_sweden__";

// Set to a shared parent domain (e.g. ".origo.test") so the session cookie
// is sent to every subdomain (verso, flux, ...). Leave unset to scope the
// cookie to the exact host that set it.
export const COOKIE_DOMAIN = process.env.ORIGO_COOKIE_DOMAIN || ".origo.test";
