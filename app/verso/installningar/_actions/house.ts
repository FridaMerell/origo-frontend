"use server"

import { revalidatePath } from "next/cache"
import { VERSO_ENDPOINTS } from "@/app/lib/config"
import { fetchOrigoApi } from "@/app/lib/api-client"
import { authedJsonHeaders } from "@/app/lib/auth-headers"
import { getCurrentUser } from "@/app/lib/dal/auth"
import { selectFacility } from "@/app/actions/facility"
import {
  houseFieldsSchema,
  houseFormSchema,
  parseCoordinate,
  type HouseFormValues,
} from "@/app/lib/schemas"

export type HouseActionState = { error?: string; success?: boolean } | undefined

/** `House.lat`/`lng` hold six decimals, so a device position is rounded to fit. */
const toCoordinate = (value: string | undefined) => {
  const number = parseCoordinate(value)
  return number === null ? null : number.toFixed(6)
}

/** Maps the form values that were given to the API's field names and types. */
function toPayload(data: Partial<HouseFormValues>) {
  return {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.address !== undefined && { address: data.address.trim() }),
    ...(data.lat !== undefined && { lat: toCoordinate(data.lat) }),
    ...(data.lng !== undefined && { lng: toCoordinate(data.lng) }),
    ...(data.modules !== undefined && { modules: data.modules }),
  }
}

async function errorMessage(response: Response, prefix: string) {
  const payload = await response.json().catch(() => null)
  return payload
    ? `${prefix}: ${JSON.stringify(payload)}`
    : `${prefix}. Försök igen. (${response.status})`
}

/** Creates a house with the current user as its first member and selects it. */
export async function createHouse(data: HouseFormValues): Promise<HouseActionState> {
  const parsed = houseFormSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Kontrollera fälten." }
  }

  const user = await getCurrentUser()
  if (!user) {
    return { error: "Du måste vara inloggad." }
  }

  const response = await fetchOrigoApi(VERSO_ENDPOINTS.facilities, {
    method: "POST",
    headers: await authedJsonHeaders(),
    body: JSON.stringify({ ...toPayload(parsed.data), members: [user.id] }),
  })
  if (!response.ok) {
    return { error: await errorMessage(response, "Huset kunde inte skapas") }
  }

  const house = (await response.json().catch(() => null)) as { id?: number | string } | null
  if (house?.id !== undefined) {
    await selectFacility(String(house.id))
  } else {
    revalidatePath("/", "layout")
  }
  return { success: true }
}

/** Updates only the fields that were changed; lat and lng are sent together. */
export async function updateHouse(
  id: string,
  data: Partial<HouseFormValues>
): Promise<HouseActionState> {
  const parsed = houseFieldsSchema.partial().safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Kontrollera fälten." }
  }

  const payload = toPayload(parsed.data)
  if (Object.keys(payload).length === 0) {
    return { success: true }
  }

  const response = await fetchOrigoApi(VERSO_ENDPOINTS.facility(id), {
    method: "PATCH",
    headers: await authedJsonHeaders(),
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    return { error: await errorMessage(response, "Ändringarna kunde inte sparas") }
  }

  revalidatePath("/", "layout")
  return { success: true }
}
