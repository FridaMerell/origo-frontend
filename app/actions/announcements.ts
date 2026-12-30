"use server"

import { ACCOUNTS_ENDPOINTS } from "@/app/lib/config"
import { fetchOrigoApi } from "@/app/lib/api-client"
import { readErrorBody, type FieldErrors } from "@/app/lib/api-errors"
import { authedJsonHeaders } from "@/app/lib/auth-headers"
import { announcementFormSchema, type AnnouncementFormValues } from "@/app/lib/schemas"

export type AnnouncementResult = {
  // False when the same announcement had already been sent.
  queued?: boolean
  error?: string
  fieldErrors?: FieldErrors<AnnouncementFormValues>
}

async function postAnnouncement(
  path: string,
  data: AnnouncementFormValues,
  extra: { key?: string } = {},
): Promise<AnnouncementResult> {
  const parsed = announcementFormSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Kontrollera fälten och försök igen." }
  }

  let response: Response
  try {
    response = await fetchOrigoApi(path, {
      method: "POST",
      headers: await authedJsonHeaders(),
      body: JSON.stringify({ ...parsed.data, ...extra }),
    })
  } catch {
    return { error: "Kunde inte nå Origos API. Försök igen." }
  }

  if (!response.ok) {
    const { message, fieldErrors } = readErrorBody<AnnouncementFormValues>(
      await response.text().catch(() => ""),
      ["domain", "title", "text", "url", "send_email"],
    )
    if (fieldErrors) return { fieldErrors }
    return { error: message ?? `Kunde inte skicka utskicket (${response.status}).` }
  }

  const body = (await response.json().catch(() => null)) as { queued?: boolean } | null
  return { queued: body?.queued !== false }
}

/** Sends the announcement to the signed-in superuser only. */
export async function testAnnouncement(data: AnnouncementFormValues): Promise<AnnouncementResult> {
  return postAnnouncement(ACCOUNTS_ENDPOINTS.announcementTest, data)
}

/** Sends the announcement to every active user, once per `key`. */
export async function sendAnnouncement(
  data: AnnouncementFormValues,
  key: string,
): Promise<AnnouncementResult> {
  return postAnnouncement(ACCOUNTS_ENDPOINTS.announcements, data, { key })
}
