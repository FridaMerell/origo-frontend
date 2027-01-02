"use server"

import { revalidatePath, updateTag } from "next/cache"
import { buildCookieHeader, fetchOrigoApi } from "@/app/lib/api-client"
import { TEMPUS_ENDPOINTS } from "@/app/lib/config"
import { getCurrentUser } from "@/app/lib/dal/auth"
import { getTempusObservationItem, type TempusObservation } from "@/app/lib/dal/tempus/observations"
import {
  getTempusSpeciesCategoriesAll,
  getTempusSpeciesItem,
  getTempusSpeciesItems,
  getTempusSpeciesPage,
  getTempusSpeciesPageByCategory,
  getTempusSpeciesPhenogram,
  TEMPUS_SPECIES_TAG,
  type TempusSeasonalOverview,
  type TempusSpecies,
  type TempusTaxonHit,
} from "@/app/lib/dal/tempus/species"
import type { TempusPage } from "@/app/lib/dal/tempus/shared"
import {
  speciesCategoryFormSchema,
  type SpeciesCategoryFormValues,
} from "@/app/lib/schemas"
import { getSessionCookies } from "@/app/lib/session"
import { responseErrorMessage } from "@/app/lib/api-errors"
import { authedJsonHeaders } from "@/app/lib/auth-headers"

export type TempusActionState = { error?: string; success?: boolean } | undefined
export type LoadSpeciesPageInput = { page?: number; pageSize?: number; search?: string; categoryTaxonId?: number | null }

const DEFAULT_PAGE_SIZE = 25
const MAX_PAGE_SIZE = 50

function isPositiveInteger(value: number | undefined): value is number {
  return Number.isInteger(value) && (value as number) > 0
}

/** Nyckel för att jämföra namn/id oberoende av versaler, mellanslag och bindestreck. */
function matchKey(value: string) {
  return value.toLocaleLowerCase("sv").replace(/[\s-]+/g, "_")
}

export async function loadSpeciesPage(input: LoadSpeciesPageInput = {}): Promise<TempusPage<TempusSpecies>> {
  const page = isPositiveInteger(input.page) ? input.page : 1
  const pageSize = isPositiveInteger(input.pageSize) ? Math.min(input.pageSize, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE
  const params = { page, page_size: pageSize, search: input.search?.trim() || undefined }
  return input.categoryTaxonId && input.categoryTaxonId > 0
    ? getTempusSpeciesPageByCategory(String(input.categoryTaxonId), params)
    : getTempusSpeciesPage(params)
}

export async function matchSpeciesValues(values: string[]): Promise<{ matchedIds: string[]; unmatched: string[] }> {
  const candidates = [...new Set(values.map((value) => value.trim()).filter(Boolean))].slice(0, 2000)
  const normalized = new Map(candidates.map((value) => [matchKey(value), value]))
  const pending = new Set(normalized.keys())
  const matchedIds = new Set<string>()
  let pageNumber = 1
  while (pending.size > 0) {
    const page = await getTempusSpeciesPage({ page: pageNumber, page_size: 50 })
    for (const species of page.results) {
      const keys = [species.swedish_name, species.scientific_name, String(species.dyntaxa_taxon_id)]
        .map(matchKey)
      if (keys.some((key) => pending.has(key))) {
        matchedIds.add(species.id)
        keys.forEach((key) => pending.delete(key))
      }
    }
    if (!page.next) break
    pageNumber += 1
  }
  return { matchedIds: [...matchedIds], unmatched: [...pending].map((key) => normalized.get(key) ?? key) }
}

export type SeasonFilter = "all" | "in_season" | "at_peak" | "out_of_season"

export type SeasonLookupResult = {
  count: number
  next: string | null
  previous: string | null
  results: TempusSeasonalOverview[]
  in_season_count: number
  at_peak_count: number
  out_of_season_count: number
  species_ids: string[]
  without_phenogram: { swedish_name: string; scientific_name: string }[]
  unmatched: string[]
}

export async function loadSeasonLookup(input: {
  values: string[]
  geoAreaId: string | null
  season: SeasonFilter
  search: string
  page: number
  pageSize: number
}): Promise<{ data?: SeasonLookupResult; error?: string }> {
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const search = new URLSearchParams({ page: String(input.page), page_size: String(input.pageSize) })
  const response = await fetchOrigoApi(`${TEMPUS_ENDPOINTS.speciesSeasonLookup}?${search}`, {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({
      values: [...new Set(input.values)],
      geo_area: input.geoAreaId,
      season: input.season,
      search: input.search,
    }),
  })
  if (!response.ok) return { error: await responseErrorMessage(response, { fieldPath: true }) }
  return { data: (await response.json()) as SeasonLookupResult }
}

export async function loadSpeciesItems(ids: string[]): Promise<TempusSpecies[]> {
  return getTempusSpeciesItems([...new Set(ids)].slice(0, 25))
}

/** Arterna för Dyntaxa-id:n, i samma ordning; id:n som inte finns hoppas över. */
export async function loadSpeciesByTaxonIds(taxonIds: string[]): Promise<TempusSpecies[]> {
  const ids = [...new Set(taxonIds.filter((id) => /^\d+$/.test(id)))].slice(0, 25)
  const species = await Promise.all(ids.map((id) => getTempusSpeciesItem(id)))
  return species.filter((item): item is TempusSpecies => item !== null)
}

export async function loadSpeciesPhenogram(id: string, geoAreaId?: string) {
  return getTempusSpeciesPhenogram(id, geoAreaId)
}

export async function rebuildCategoryPhenograms(categoryId: string): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: "Du måste vara inloggad." }
  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesGeneratePhenograms, {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({ species_category: categoryId }),
  })
  if (response.ok) return { ok: true }
  return { ok: false, error: await responseErrorMessage(response, { fieldPath: true }) }
}

export type SpeciesDetail = {
  species: TempusSpecies
  observation: TempusObservation | null
  speciesHref: string | null
}

export async function loadSpeciesDetail(speciesId: string, observationId?: string): Promise<SpeciesDetail | null> {
  const [species, observation, categories] = await Promise.all([
    getTempusSpeciesItems([speciesId]).then((items) => items[0] ?? null),
    observationId ? getTempusObservationItem(observationId) : Promise.resolve(null),
    getTempusSpeciesCategoriesAll(),
  ])
  if (!species) return null

  const category = categories
    .filter((item) => item.taxon_id && item.species.includes(species.id))
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary))[0]
  const speciesHref = category?.taxon_id
    ? `/taxa/${category.taxon_id}/${species.dyntaxa_taxon_id}`
    : null

  return { species, observation, speciesHref }
}

export async function createSpeciesCategory(data: SpeciesCategoryFormValues): Promise<TempusActionState> {
  const parsed = speciesCategoryFormSchema.safeParse(data)
  if (!parsed.success) return { error: "Kontrollera fälten och försök igen." }
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesCategories, {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({
      label: parsed.data.label.trim(),
      image_url: parsed.data.image_url?.trim() ?? "",
      taxon_id: parsed.data.taxon_id,
      species: parsed.data.species,
    }),
  })
  if (!response.ok) {
    return { error: await responseErrorMessage(response, { fieldPath: true }) }
  }
  updateTag(TEMPUS_SPECIES_TAG)
  revalidatePath("/taxa")
  return { success: true }
}

function normalizeTaxonHit(raw: unknown): TempusTaxonHit {
  const record = (raw ?? {}) as Record<string, unknown>
  const toNumber = (value: unknown) => {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  const toString = (value: unknown) => typeof value === "string" ? value : ""
  return {
    taxon_id: toNumber(record.taxon_id ?? record.taxonId ?? record.dyntaxa_taxon_id ?? record.id),
    scientific_name: toString(record.scientific_name ?? record.scientificName),
    swedish_name: toString(record.swedish_name ?? record.swedishName ?? record.vernacular_name) || null,
    taxon_rank: toString(record.taxon_rank ?? record.rank ?? record.taxonRank),
  }
}

export async function searchTaxa(query: string, underTaxonId?: number | null): Promise<{ hits: TempusTaxonHit[]; error?: string }> {
  const q = query.trim()
  if (q.length < 2) return { hits: [] }
  const { sessionId, csrfToken } = await getSessionCookies()
  if (!sessionId) return { hits: [], error: "Du måste vara inloggad." }
  const search = new URLSearchParams({ q })
  if (typeof underTaxonId === "number" && underTaxonId > 0) search.set("under_taxon_id", String(underTaxonId))
  const response = await fetchOrigoApi(`${TEMPUS_ENDPOINTS.speciesSearch}?${search}`, {
    headers: { Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }) },
  })
  if (!response.ok) return { hits: [], error: `Sökningen misslyckades (${response.status}).` }
  const raw: unknown = await response.json().catch(() => [])
  return { hits: (Array.isArray(raw) ? raw : []).map(normalizeTaxonHit).filter((hit) => hit.taxon_id > 0) }
}

export type RegisterSpeciesResult = { queued: number; error?: string }
export type ImportSpeciesChecklistState = { success?: boolean; message?: string; error?: string }

export async function importSpeciesChecklist(
  speciesCategory: string,
  _previousState: ImportSpeciesChecklistState,
  formData: FormData,
): Promise<ImportSpeciesChecklistState> {
  if (!speciesCategory.trim()) return { error: "Artkategorin saknas." }
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) return { error: "Välj en CSV-fil att importera." }
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const { sessionId, csrfToken } = await getSessionCookies()
  const body = new FormData()
  body.set("species_category", speciesCategory)
  body.set("file", file, file.name)
  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesImportChecklist, {
    method: "POST",
    headers: {
      "X-CSRFToken": csrfToken ?? "",
      Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }),
    },
    body,
  })
  if (!response.ok) {
    return { error: await responseErrorMessage(response, { fieldPath: true }) }
  }
  updateTag(TEMPUS_SPECIES_TAG)
  revalidatePath("/taxa")
  return { success: true, message: "Filen har validerats och arterna har lagts i importkön." }
}

export async function registerSpeciesBatch(speciesCategory: string, taxonIds: number[]): Promise<RegisterSpeciesResult> {
  const ids = [...new Set(taxonIds.filter((id) => Number.isInteger(id) && id > 0))]
  if (!speciesCategory.trim()) return { queued: 0, error: "Artkategorin saknas." }
  if (ids.length === 0) return { queued: 0, error: "Inga arter att registrera." }
  if (!(await getCurrentUser())) return { queued: 0, error: "Du måste vara inloggad." }
  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesRegisterBatch, {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({ species_category: speciesCategory, dyntaxa_taxon_ids: ids }),
  })
  if (!response.ok) return { queued: 0, error: await responseErrorMessage(response, { fieldPath: true }) }
  const body = (await response.json().catch(() => ({}))) as { queued?: number }
  return { queued: body.queued ?? ids.length }
}

type FollowSpeciesOptions = { priority?: number; notificationsEnabled?: boolean }
type SpeciesFollow = { id: string; species: number | string }

export async function followSpecies(taxonId: string, options: FollowSpeciesOptions = {}): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: "Du måste vara inloggad." }
  const headers = await authedJsonHeaders()
  const body = { species: Number(taxonId), priority: options.priority ?? 2, notifications_enabled: options.notificationsEnabled ?? false }
  const followsResponse = await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesFollowsMine, { headers })
  if (!followsResponse.ok) {
    return { ok: false, error: await responseErrorMessage(followsResponse, { fieldPath: true }) }
  }
  const follows: unknown = await followsResponse.json().catch(() => [])
  const existing = Array.isArray(follows)
    ? (follows as SpeciesFollow[]).find((follow) => String(follow.species) === taxonId)
    : undefined
  const response = existing
    ? await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesFollowItem(existing.id), {
      method: "PATCH",
      headers,
      body: JSON.stringify({ notifications_enabled: body.notifications_enabled }),
    })
    : await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesFollow, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    })
  if (response.ok) return { ok: true }
  return { ok: false, error: await responseErrorMessage(response, { fieldPath: true }) }
}

export async function unfollowSpecies(taxonId: string): Promise<{ ok: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { ok: false, error: "Du måste vara inloggad." }
  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.speciesUnfollow(taxonId), {
    method: "DELETE",
    headers: await authedJsonHeaders(),
  })
  if (response.ok) return { ok: true }
  return { ok: false, error: await responseErrorMessage(response, { fieldPath: true }) }
}

export async function getFollowedSpecies(): Promise<TempusSpecies[]> {
  if (!(await getCurrentUser())) return []
  const followed: TempusSpecies[] = []
  let pageNumber = 1
  while (true) {
    const page = await getTempusSpeciesPage({ is_followed: true, page: pageNumber, page_size: 50 })
    followed.push(...page.results)
    if (!page.next) break
    pageNumber += 1
  }
  return followed
}
