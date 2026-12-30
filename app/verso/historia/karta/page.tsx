import type { Metadata } from "next"
import { HistoricalMapExplorer } from "@/app/components/historical-map/HistoricalMapExplorer"
import { getSelectedFacility } from "@/app/lib/selected-facility"
import { PageHeader } from "@/app/verso/ui/PageHeader"

export const metadata: Metadata = {
  title: "Historisk karta | Verso",
  description: "Historiska orter, kartblad och lämningar runt huset.",
}

export default async function HistoricalMapPage() {
  const house = await getSelectedFacility()
  const center = house?.lat != null && house.lng != null ? { lon: Number(house.lng), lat: Number(house.lat) } : null

  return (
    <div className="container flex min-w-0 flex-1 flex-col gap-4 py-5 sm:py-8">
      <PageHeader title="Historisk karta" />
      <HistoricalMapExplorer key={house?.id ?? "none"} center={center} />
    </div>
  )
}
