"use server"

import { DeleteObjectCommand } from "@aws-sdk/client-s3"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { fetchOrigoApi } from "@/app/lib/api-client"
import { responseErrorMessage } from "@/app/lib/api-errors"
import { authedJsonHeaders } from "@/app/lib/auth-headers"
import { TEMPUS_ENDPOINTS } from "@/app/lib/config"
import { getCurrentUser } from "@/app/lib/dal/auth"
import { getTempusRecordingsPage, type TempusRecording } from "@/app/lib/dal/tempus/recordings"
import type { TempusPage } from "@/app/lib/dal/tempus/shared"
import { getTempusSpeciesItems } from "@/app/lib/dal/tempus/species"
import { observationFormSchema, type ObservationFormValues } from "@/app/lib/schemas"
import { STORAGE_BUCKET, deleteFromVolume, storage, storageKeyFromUrl } from "@/app/lib/storage"

export type RecordingResult = {
  success?: boolean
  /** Set when the recording was deleted even though `error` reports that its file was left in R2. */
  deleted?: boolean
  recording?: TempusRecording
  error?: string
}

export type RecordingRow = TempusRecording & { speciesName: string | null; scientificName: string | null }

/**
 * One page of clips, newest first, with the species names; `identified` null means all clips,
 * `mine` only the user's own.
 */
export async function loadRecordingsPage(input: {
  page: number
  pageSize: number
  identified: boolean | null
  mine: boolean
}): Promise<TempusPage<RecordingRow>> {
  const recordings = await getTempusRecordingsPage({
    page: input.page,
    page_size: input.pageSize,
    has_species: input.identified ?? undefined,
    mine: input.mine || undefined,
  })
  const species = await getTempusSpeciesItems(
    recordings.results.flatMap((recording) => (recording.species ? [recording.species] : [])),
  )
  const byId = new Map(species.map((item) => [item.id, item]))
  return {
    ...recordings,
    results: recordings.results.map((recording) => {
      const match = recording.species ? byId.get(recording.species) : undefined
      const speciesName = match ? match.swedish_name || match.scientific_name : recording.species_detail?.swedish_name || null
      return {
        ...recording,
        speciesName,
        scientificName: match && match.scientific_name !== speciesName ? match.scientific_name : null,
      }
    }),
  }
}

/** Sends one change to the recording endpoint and returns the saved recording. */
async function writeRecording(path: string, method: "POST" | "PATCH", body: object): Promise<RecordingResult> {
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const response = await fetchOrigoApi(path, {
    method,
    headers: await authedJsonHeaders(),
    body: JSON.stringify(body),
  })
  if (!response.ok) return { error: await responseErrorMessage(response, { fieldPath: true }) }
  const recording = (await response.json().catch(() => null)) as TempusRecording | null
  if (!recording?.id) return { error: "Inspelningen sparades men svaret gick inte att läsa." }
  revalidatePath("/ljud")
  return { success: true, recording }
}

/** Registers a clip already uploaded to R2 (see /api/upload, folder "tempus-recordings"). */
export async function createRecording(url: string): Promise<RecordingResult> {
  if (!z.string().url().safeParse(url).success) return { error: "Ljudfilens adress är ogiltig." }
  return writeRecording(TEMPUS_ENDPOINTS.recordings, "POST", { url })
}

/** Identifies the clip (a Tempus species id), or clears the species with null. */
export async function setRecordingSpecies(id: string, species: string | null): Promise<RecordingResult> {
  if (species !== null && !z.string().uuid().safeParse(species).success) return { error: "Välj en art." }
  return writeRecording(`${TEMPUS_ENDPOINTS.recordings}${id}/`, "PATCH", { species })
}

/** Links the clip to an own observation of its species, or unlinks it with null. */
export async function setRecordingObservation(id: string, observation: string | null): Promise<RecordingResult> {
  if (observation !== null && !z.string().uuid().safeParse(observation).success) return { error: "Observationen är ogiltig." }
  const result = await writeRecording(`${TEMPUS_ENDPOINTS.recordings}${id}/`, "PATCH", { observation })
  if (result.success) revalidatePath("/observationer")
  return result
}

const recordingObservationSchema = observationFormSchema.omit({ species: true })

/** Creates an observation of the clip's species and links the clip to it. */
export async function createObservationFromRecording(
  id: string,
  input: Omit<ObservationFormValues, "species">,
): Promise<RecordingResult> {
  const parsed = recordingObservationSchema.safeParse(input)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Kontrollera fälten och försök igen." }
  }
  const result = await writeRecording(`${TEMPUS_ENDPOINTS.recordings}${id}/observation/`, "POST", parsed.data)
  if (result.success) revalidatePath("/observationer")
  return result
}

// Deletes the recording in Django, then its sound file in R2. Django only has the
// recording's URL; the R2 credentials live here.
export async function deleteRecording(id: string): Promise<RecordingResult> {
  if (!(await getCurrentUser())) return { error: "Du måste vara inloggad." }
  const endpoint = `${TEMPUS_ENDPOINTS.recordings}${id}/`
  const headers = await authedJsonHeaders()

  // Django only returns the user's own recordings.
  const found = await fetchOrigoApi(endpoint, { headers })
  if (found.status === 404) return { success: true }
  if (!found.ok) return { error: await responseErrorMessage(found, { fieldPath: true }) }
  const { url } = (await found.json()) as { url: string }

  const deleted = await fetchOrigoApi(endpoint, { method: "DELETE", headers })
  if (!deleted.ok && deleted.status !== 404) {
    return { error: await responseErrorMessage(deleted, { fieldPath: true }) }
  }
  revalidatePath("/ljud")

  const key = storageKeyFromUrl(url)
  if (!key) return { deleted: true, error: "Inspelningen är borttagen, men ljudfilens adress kändes inte igen, så filen ligger kvar." }
  // Filen ligger på volymen eller, om volymen inte tog emot den, i R2.
  const onVolume = await deleteFromVolume(key)
  if (onVolume === "deleted") return { success: true }
  try {
    await storage.send(new DeleteObjectCommand({ Bucket: STORAGE_BUCKET, Key: key }))
  } catch (error) {
    console.error("Deleting recording from R2 failed:", error)
    return { deleted: true, error: "Inspelningen är borttagen, men ljudfilen kunde inte tas bort från lagringen." }
  }
  if (onVolume === "failed") {
    return { deleted: true, error: "Inspelningen är borttagen, men filvolymen svarade inte, så ljudfilen kan ligga kvar där." }
  }
  return { success: true }
}
