import type { ReactNode } from "react"

/** En uppgift i en <dl>: liten rubrik och värdet under. Visas inte utan värde. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (!children) return null
  return (
    <div className="flex flex-col">
      <dt className="text-xs font-semibold text-text-faint">{label}</dt>
      <dd className="m-0 text-sm text-text">{children}</dd>
    </div>
  )
}
