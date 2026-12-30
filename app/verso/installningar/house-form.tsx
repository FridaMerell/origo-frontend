"use client"

import { useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@/app/components/form/zodResolver"
import { Field, fieldInputClass } from "@/app/components/form/Field"
import { CheckboxGroup } from "@/app/components/form/CheckboxGroup"
import { useSubmitAction } from "@/app/components/form/useSubmitAction"
import { FormActions, FormRootError } from "@/app/components/form/FormFeedback"
import { CurrentLocationButton } from "@/app/components/ui/CurrentLocationButton"
import { houseFormSchema, HOUSE_MODULES, type HouseFormValues, type HouseModule } from "@/app/lib/schemas"
import type { Facility } from "@/app/lib/dal"
import { createHouse, updateHouse } from "./_actions/house"

const MODULE_LABELS: Record<HouseModule, string> = {
  bookings: "Kalender",
  weather: "Väder",
  residential_heating: "Uppvärmning",
}
const MODULE_OPTIONS = HOUSE_MODULES.map((value) => ({ value, label: MODULE_LABELS[value] }))

const isHouseModule = (value: string): value is HouseModule =>
  (HOUSE_MODULES as readonly string[]).includes(value)

function defaultValues(facility?: Facility): HouseFormValues {
  if (!facility) {
    return { name: "", address: "", lat: "", lng: "", modules: ["bookings", "weather"] }
  }
  return {
    name: facility.name,
    address: facility.address ?? "",
    lat: facility.lat == null ? "" : String(facility.lat),
    lng: facility.lng == null ? "" : String(facility.lng),
    modules: (facility.modules ?? []).filter(isHouseModule),
  }
}

/**
 * Creates a house, or edits `facility` when given. An edit sends only the changed fields;
 * a changed coordinate sends both lat and lng.
 */
export function HouseForm({ facility, onSaved }: { facility?: Facility; onSaved?: () => void }) {
  const [saved, setSaved] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    reset,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm<HouseFormValues>({
    resolver: zodResolver(houseFormSchema),
    defaultValues: defaultValues(facility),
  })
  const submit = useSubmitAction(setError)

  const onSubmit = handleSubmit((data) => {
    setSaved(false)
    if (!facility) return submit(() => createHouse(data), onSaved)

    const changed: Partial<HouseFormValues> = {}
    if (dirtyFields.name) changed.name = data.name
    if (dirtyFields.address) changed.address = data.address
    if (dirtyFields.lat || dirtyFields.lng) {
      changed.lat = data.lat
      changed.lng = data.lng
    }
    if (dirtyFields.modules) changed.modules = data.modules
    return submit(
      () => updateHouse(facility.id, changed),
      () => {
        reset(data)
        setSaved(true)
        onSaved?.()
      }
    )
  })

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Namn" error={errors.name}>
        <input type="text" className={fieldInputClass} {...register("name")} />
      </Field>

      <Field label="Adress (valfritt)" error={errors.address}>
        <input type="text" autoComplete="street-address" className={fieldInputClass} {...register("address")} />
      </Field>

      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Latitud" error={errors.lat}>
            <input type="text" inputMode="decimal" className={fieldInputClass} {...register("lat")} />
          </Field>
          <Field label="Longitud" error={errors.lng}>
            <input type="text" inputMode="decimal" className={fieldInputClass} {...register("lng")} />
          </Field>
        </div>
        <div className="flex flex-col items-start gap-1">
          <CurrentLocationButton
            size="sm"
            variant="paper-bordered"
            onLocate={({ latitude, longitude }) => {
              setValue("lat", latitude.toFixed(6), { shouldDirty: true, shouldValidate: true })
              setValue("lng", longitude.toFixed(6), { shouldDirty: true, shouldValidate: true })
            }}
          />
        </div>
      </div>

      <Controller
        control={control}
        name="modules"
        render={({ field }) => (
          <CheckboxGroup<HouseModule>
            label="Moduler"
            options={MODULE_OPTIONS}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />

      <FormRootError error={errors.root} />
      {saved && !isDirty && (
        <p role="status" className="m-0 text-sm text-text-muted">
          Ändringarna är sparade.
        </p>
      )}
      <FormActions isSubmitting={isSubmitting} submitLabel={facility ? "Spara" : "Skapa hus"} />
    </form>
  )
}
