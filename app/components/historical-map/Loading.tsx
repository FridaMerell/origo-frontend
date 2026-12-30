import { VersoSpinner } from "@/app/components/ui/Splash"

/** Versos spinner i liten storlek, med en text för skärmläsare och syn. */
export function Loading({ label, size = 20 }: { label?: string; size?: number }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-sm text-text-muted">
      <VersoSpinner size={size} />
      {label ?? <span className="sr-only">Hämtar</span>}
    </span>
  )
}
