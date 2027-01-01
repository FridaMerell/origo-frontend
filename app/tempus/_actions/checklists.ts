"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { fetchOrigoApi } from "@/app/lib/api-client"
import { TEMPUS_ENDPOINTS } from "@/app/lib/config"
import { getCurrentUser } from "@/app/lib/dal/auth"
import { getTempusObservations } from "@/app/lib/dal/tempus/observations"
import {
  getTempusChecklistRegisterPage,
  type TempusChecklistRegisterRow,
} from "@/app/lib/dal/tempus/checklists"
import type { TempusPage } from "@/app/lib/dal/tempus/shared"
import { formatDateLongOrNull } from "@/app/lib/formatters"
import {
  checklistFormSchema,
  type ChecklistFormValues,
} from "@/app/lib/schemas"
import { responseErrorMessage } from "@/app/lib/api-errors"
import { authedJsonHeaders } from "@/app/lib/auth-headers"

export type CreateChecklistResult = {
  success?: boolean
  checklistId?: string
  createdItems?: number
  error?: string
}

const checklistUpdatePayloadSchema = z.object({
  metadata: z.object({
    name: z.string().trim().min(1, "Namn krävs.").optional(),
    description: z.string().trim().optional(),
    auto_add: z.boolean().optional(),
    start_date: z.string().nullable().optional(),
    end_date: z.string().nullable().optional(),
    geo_area: z.string().uuid("Välj ett giltigt område.").nullable().optional(),
    locale: z.coerce.number().int().positive("Välj en giltig plats.").nullable().optional(),
  }).strict(),
  addSpeciesIds: z.array(z.string().uuid()),
  removeItemIds: z.array(z.string().uuid()),
  nextSequence: z.number().int().positive(),
})
export type ChecklistUpdatePayload = z.infer<typeof checklistUpdatePayloadSchema>

export async function createChecklist(input: ChecklistFormValues): Promise<CreateChecklistResult> {
  const parsed = checklistFormSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Kontrollera fälten och försök igen." }
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }

  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.checklists, {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({
      name: parsed.data.name,
      description: parsed.data.description,
      auto_add: parsed.data.auto_add,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      geo_area: parsed.data.geo_area,
      locale: parsed.data.locale,
      route: null,
      species: parsed.data.species,
      species_category_ids: parsed.data.species_category_ids,
    }),
  })
  if (!response.ok) {
    return { error: await responseErrorMessage(response, { fieldPath: true }) }
  }
  const checklist = (await response.json().catch(() => null)) as { id?: unknown } | null
  if (typeof checklist?.id !== "string") return { error: "Checklistan skapades, men svaret saknade ett checklist-ID." }
  revalidatePath("/checklistor")
  revalidatePath(`/checklistor/${checklist.id}`)
  return { success: true, checklistId: checklist.id }
}

/** Sedda eller osedda först; utan värde sorteras registret på löpnummer. */
export type ChecklistRegisterOrdering = "observed" | "unobserved"

function parseChecklistRegisterOrdering(value: unknown): ChecklistRegisterOrdering | null {
  return value === "observed" || value === "unobserved" ? value : null
}

/** ``ordering`` kan komma direkt ur adressen; okända värden ger löpnummerordning. */
export type LoadChecklistRegisterPageInput = { checklistId: string; page?: number; search?: string, completed?: boolean|null, ordering?: string | null }

const checklistRegisterPageSize = 100

export type ChecklistObservationPoint = {
  id: string
  coordinates: [number, number]
  label: string
}

export async function loadChecklistRegisterPage({
  checklistId,
  page = 1,
  search = "",
  completed = null,
  ordering = null,
}: LoadChecklistRegisterPageInput): Promise<TempusPage<TempusChecklistRegisterRow>> {
  const requestedPage = Number.isInteger(page) && page > 0 ? page : 1
  const normalizedSearch = search.trim().toLocaleLowerCase("sv")
  return getTempusChecklistRegisterPage(checklistId, {
    page: requestedPage,
    page_size: checklistRegisterPageSize,
    search: normalizedSearch || undefined,
    is_completed: completed,
    ordering: parseChecklistRegisterOrdering(ordering) ?? undefined,
  })
}

export async function loadChecklistObservationPoints(
  checklistId: string,
): Promise<ChecklistObservationPoint[]> {
  const observations = await getTempusObservations({ checklist: checklistId, ordering: "-observed_at" })
  return observations.flatMap((observation) => {
    if (!("coordinates" in observation.location)) return []
    const [longitude, latitude] = observation.location.coordinates
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return []
    const observedAt = formatDateLongOrNull(observation.observed_at)
    const speciesName = observation.species_detail.swedish_name || "Okänd art"
    return [{
      id: observation.id,
      coordinates: [longitude, latitude] as [number, number],
      label: `${speciesName}${observedAt ? ` · ${observedAt}` : ""}`,
    }]
  })
}

export async function updateChecklist(
  id: string,
  input: ChecklistUpdatePayload,
): Promise<CreateChecklistResult> {
  const parsed = checklistUpdatePayloadSchema.safeParse(input)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path.join(".")
    return { error: `${field ? `${field}: ` : ""}${issue?.message ?? "Kontrollera ändringarna och försök igen."}` }
  }
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const headers = await authedJsonHeaders()
  const metadataResponsePromise = Object.keys(parsed.data.metadata).length > 0
    ? fetchOrigoApi(`${TEMPUS_ENDPOINTS.checklists}${id}/`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(parsed.data.metadata),
    })
    : Promise.resolve<Response | null>(null)

  const { addSpeciesIds, removeItemIds, nextSequence } = parsed.data
  const [metadataResponse, removalResponses, additionResponses] = await Promise.all([
    metadataResponsePromise,
    Promise.all(removeItemIds.map((itemId) =>
      fetchOrigoApi(`${TEMPUS_ENDPOINTS.checklistItems}${itemId}/`, { method: "DELETE", headers }),
    )),
    Promise.all(addSpeciesIds.map((speciesId, index) =>
      fetchOrigoApi(TEMPUS_ENDPOINTS.checklistItems, {
        method: "POST",
        headers,
        body: JSON.stringify({ checklist: id, species: speciesId, sequence: nextSequence + index, notes: "" }),
      }),
    )),
  ])
  if (metadataResponse && !metadataResponse.ok) {
    return { error: await responseErrorMessage(metadataResponse, { fieldPath: true }) }
  }
  const changeResponses = [
    ...removalResponses,
    ...additionResponses,
  ]
  const failed = changeResponses.find((itemResponse) => !itemResponse.ok && itemResponse.status !== 404)
  if (failed) {
    const reason = await responseErrorMessage(failed, { fieldPath: true })
    return { checklistId: id, error: `Checklistan sparades, men artlistan kunde inte uppdateras helt. ${reason}` }
  }

  return { success: true, checklistId: id }
}

export async function deleteChecklist(id: string): Promise<{ success?: boolean; error?: string }> {
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const response = await fetchOrigoApi(`${TEMPUS_ENDPOINTS.checklists}${id}/`, {
    method: "DELETE",
    headers: await authedJsonHeaders(),
  })
  if (!response.ok && response.status !== 404) {
    return { error: await responseErrorMessage(response, { fieldPath: true }) }
  }
  revalidatePath("/checklistor")
  return { success: true }
}

type ChecklistSyncResult = { success?: boolean; error?: string }

export async function syncChecklistCategory(
  id: string,
  speciesCategoryId: string,
): Promise<ChecklistSyncResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Checklistan har ett ogiltigt ID." }
  if (!z.string().uuid().safeParse(speciesCategoryId).success) return { error: "Välj en giltig kategori." }
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }

  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.checklistSyncCategory(id), {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({ species_category_id: speciesCategoryId }),
  })
  if (!response.ok) {
    return { error: await responseErrorMessage(response, { fieldPath: true }) }
  }

  revalidatePath("/checklistor")
  revalidatePath(`/checklistor/${id}`)
  return { success: true }
}

export async function syncChecklistObservations(id: string): Promise<ChecklistSyncResult> {
  if (!z.string().uuid().safeParse(id).success) return { error: "Checklistan har ett ogiltigt ID." }
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }

  const response = await fetchOrigoApi(TEMPUS_ENDPOINTS.observationsSyncChecklists, {
    method: "POST",
    headers: await authedJsonHeaders(),
  })
  if (!response.ok) {
    return { error: await responseErrorMessage(response, { fieldPath: true }) }
  }

  revalidatePath("/checklistor")
  revalidatePath(`/checklistor/${id}`)
  revalidatePath("/observationer")
  return { success: true }
}
