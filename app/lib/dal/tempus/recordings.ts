import { cache } from "react"
import { TEMPUS_ENDPOINTS } from "@/app/lib/config"
import { fetchItem } from "@/app/lib/dal/client"
import { fetchTempusPage, paginationQuery, type TempusListParams, type TempusPage } from "./shared"
import type { TempusObservationSpeciesDetail } from "./observations"

// A sound clip the user uploaded. The file lies in R2 under
// tempus/<user>/recordings/ and is read through /api/files. The species is
// empty until the clip has been identified; `observation` is the uploader's
// observation of the same species. Every signed-in user sees
// every clip; `mine: true` lists only one's own.
export type TempusRecording = {
  id: string
  user: number
  username: string
  first_name: string
  last_name: string
  // Only the uploader may change or delete a clip; decided by the backend.
  editable: boolean
  url: string
  species: string | null
  species_detail: TempusObservationSpeciesDetail | null
  observation: string | null
  created_at: string
}

export const getTempusRecordingsPage = cache(
  async (params?: TempusListParams): Promise<TempusPage<TempusRecording>> => {
    const query = paginationQuery(params, 25, 100)
    const page = await fetchTempusPage<TempusRecording>(TEMPUS_ENDPOINTS.recordings, query)
    return { ...page, pageSize: query.page_size }
  },
)

export const getTempusRecordingItem = cache(
  (id: string): Promise<TempusRecording | null> =>
    fetchItem(`${TEMPUS_ENDPOINTS.recordings}${id}/`)
)
