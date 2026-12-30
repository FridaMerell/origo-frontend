import { type NextRequest } from "next/server"
import { buildCookieHeader, fetchOrigoApi } from "@/app/lib/api-client"
import { getSessionCookies } from "@/app/lib/session"

// Passes geodata requests to the backend with the session, and passes the
// answer back untouched: block files are streamed as stored, and their
// Cache-Control (immutable per version) reaches the browser as the backend set it.
export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params
  const { sessionId, csrfToken } = await getSessionCookies()
  if (!sessionId) return Response.json({ detail: "Inloggning krävs." }, { status: 401 })

  const query = request.nextUrl.searchParams.size ? `?${request.nextUrl.searchParams}` : ""
  const response = await fetchOrigoApi(`/api/geodata/${path.map(encodeURIComponent).join("/")}/${query}`, {
    headers: { Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }) },
    cache: "no-store",
  })

  const headers = new Headers({ "Content-Type": response.headers.get("Content-Type") ?? "application/json" })
  const cacheControl = response.headers.get("Cache-Control")
  if (cacheControl) headers.set("Cache-Control", cacheControl)
  return new Response(response.body, { status: response.status, headers })
}
