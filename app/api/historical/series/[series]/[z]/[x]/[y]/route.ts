import { HISTORICAL_ENDPOINTS } from "@/app/lib/config"
import { proxyTile } from "@/app/api/historical/tile-proxy"

type Params = { series: string; z: string; x: string; y: string }

const WHOLE_NUMBER = /^\d+$/
const SERIES = /^[a-z]+$/

// En ruta ur Lantmäteriets häradsekonomiska, ekonomiska eller generalstabskarta via
// backenden. ?v= i adressen är bara till för att webbläsaren ska hämta om
// rutan när fler blad blivit klara.
export async function GET(_request: Request, { params }: { params: Promise<Params> }) {
  const { series, z, x, y } = await params
  if (!SERIES.test(series) || ![z, x, y].every((value) => WHOLE_NUMBER.test(value))) {
    return Response.json({ detail: "Okänd ruta." }, { status: 400 })
  }
  return proxyTile(HISTORICAL_ENDPOINTS.seriesTile(series, z, x, y))
}
