import { buildCookieHeader, fetchOrigoApi } from "@/app/lib/api-client"
import { getSessionCookies } from "@/app/lib/session"

// Orsaken till att fetch kastade: undici lägger det egentliga felet
// (t.ex. ECONNRESET) i cause.
function failure(error: unknown) {
  if (!(error instanceof Error)) return "okänt fel"
  const cause = error.cause instanceof Error ? error.cause.message : null
  return cause ? `${error.message} (${cause})` : error.message
}

/**
 * En kartruta från backenden till webbläsaren: bilden och dess Cache-Control
 * går vidare oförändrade. Bryts anropet innan backenden svarat blir det ett
 * 502 med orsaken, aldrig ett okänt 500.
 */
export async function proxyTile(path: string) {
  const { sessionId, csrfToken } = await getSessionCookies()
  if (!sessionId) return Response.json({ detail: "Inloggning krävs." }, { status: 401 })

  let response: Response
  try {
    response = await fetchOrigoApi(path, {
      headers: { Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }) },
      cache: "no-store",
    })
  } catch (error) {
    return Response.json(
      { detail: `Backenden svarade inte på rutan: ${failure(error)}` },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    )
  }

  const headers = new Headers({ "Content-Type": response.headers.get("Content-Type") ?? "application/json" })
  const cacheControl = response.headers.get("Cache-Control")
  if (cacheControl) headers.set("Cache-Control", cacheControl)
  return new Response(response.body, { status: response.status, headers })
}
