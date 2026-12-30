"use client"

import { useFacilities } from "@/app/verso/_state/verso-context"
import { PageHeader } from "@/app/verso/ui/PageHeader"
import { HouseForm } from "./house-form"

export default function SettingsView() {
  const { selectedFacility } = useFacilities()

  return (
    <div className="container flex min-w-0 flex-1 flex-col gap-4 py-5 sm:py-8">
      <PageHeader title="Inställningar" meta={selectedFacility?.name} />

      {selectedFacility ? (
        <HouseForm key={selectedFacility.id} facility={selectedFacility} />
      ) : (
        <p className="m-0 text-sm text-text-muted">Inget hus valt.</p>
      )}
    </div>
  )
}
