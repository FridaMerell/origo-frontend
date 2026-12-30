import { HISTORICAL_ENDPOINTS } from "@/app/lib/config"
import { proxyTile } from "@/app/api/historical/tile-proxy"

type Params = { series: string; z: string; x: string; y: string }

const WHOLE_NUMBER = /^\d+$/
const SERIES = /^[a-z]+$/
const YEAR = /^\d{4}$/

// En ruta ur Lantmäteriets häradsekonomiska, ekonomiska eller generalstabskarta via
// backenden, som läser den färdig från lagringen. ?year= väljer upplaga; utan
// år visas varje blads äldsta.
export async function GET(request: Request, { params }: { params: Promise<Params> }) {
  const { series, z, x, y } = await params
  const year = new URL(request.url).searchParams.get("year")
  if (!SERIES.test(series) || ![z, x, y].every((value) => WHOLE_NUMBER.test(value)) || (year && !YEAR.test(year))) {
    return Response.json({ detail: "Okänd ruta." }, { status: 400 })
  }
  return proxyTile(HISTORICAL_ENDPOINTS.seriesTile(series, z, x, y, year))
}
