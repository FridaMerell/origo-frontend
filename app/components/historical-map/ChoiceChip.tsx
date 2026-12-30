import type { ReactNode } from "react"

// Versos filterpiller (som i Bilder och Historia), som knapp i stället för länk:
// kartan väljer utan att byta adress.
export function ChoiceChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs duration-200 ${
        selected
          ? "border-accent bg-accent-wash text-accent"
          : "border-border text-text-muted hover:bg-accent-wash hover:text-accent"
      }`}
    >
      {children}
    </button>
  )
}
