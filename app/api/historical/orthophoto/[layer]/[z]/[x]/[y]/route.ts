import { HISTORICAL_ENDPOINTS } from "@/app/lib/config"
import { proxyTile } from "@/app/api/historical/tile-proxy"

type Params = { layer: string; z: string; x: string; y: string }

const WHOLE_NUMBER = /^\d+$/
// Lagrets nyckel, t.ex. "1960", "2003-farg" eller "2004-ir".
const LAYER = /^\d{4}(-[a-z]+)?$/

// En ruta ur Lantmäteriets historiska ortofoton via backenden, som har
// kontouppgifterna.
export async function GET(_request: Request, { params }: { params: Promise<Params> }) {
  const { layer, z, x, y } = await params
  if (!LAYER.test(layer) || ![z, x, y].every((value) => WHOLE_NUMBER.test(value))) {
    return Response.json({ detail: "Okänd ruta." }, { status: 400 })
  }
  return proxyTile(HISTORICAL_ENDPOINTS.orthophoto(layer, z, x, y))
}
